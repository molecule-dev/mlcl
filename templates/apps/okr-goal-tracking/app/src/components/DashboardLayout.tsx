import type { FormEvent, ReactElement } from 'react'
import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, useIsDesktop } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { NAV_SECTIONS } from './navSections.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Dashboard shell for the auth'd Ascent surface — the SHARED
 * `ResponsiveAppShell` compound from `@molecule/app-ui-react`.
 *
 * The shell owns the breakpoint split (768px, one chrome mounted per
 * breakpoint): the desktop sidebar and the mobile drawer (full APG dialog —
 * focus trap, Escape/backdrop close, scroll lock, auto-close on navigation)
 * render the SAME sectioned nav element, and the mobile-only top bar renders
 * the 44px menu trigger itself. The former hand-rolled MobileNav drawer
 * state machine, AscentSideNav rail and the local useIsMobile hook are
 * deleted with it.
 *
 * Nav targets/labels (i18n), longest-prefix active highlighting,
 * `aria-current="page"`, the dark indigo Ascent palette and the New
 * Objective CTA (sidebar/drawer footer) are preserved. The topbar search
 * routes to /objectives?q=… on desktop (the Objectives page reads ?q); the
 * notifications shortcut stays mobile-only, as before.
 */

/** Flattened nav items, for longest-prefix active resolution. */
const NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items)

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('sky-400'),
  ].join(' ')

export function DashboardLayout(): ReactElement {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isDesktop = useIsDesktop()
  const [search, setSearch] = useState('')

  const handleSearchSubmit = (e: FormEvent): void => {
    e.preventDefault()
    const q = search.trim()
    navigate(q ? `/objectives?q=${encodeURIComponent(q)}` : '/objectives')
  }

  // Single-active-item resolution: highlight the nav item whose `to` is the
  // longest prefix-match of the current pathname (never highlight every
  // ancestor).
  const activeTo = NAV_ITEMS.reduce<string | null>((best, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return best
    if (best === null) return item.to
    return item.to.length > best.length ? item.to : best
  }, null)

  // Same-route clicks append `#top` so the URL still changes (no dead links).
  const safeTarget = (to: string): string => {
    const samePath = pathname === to || pathname + '/' === to
    return samePath ? `${to.replace(/\/$/, '')}#top` : to
  }

  const renderNavSections = (): ReactElement[] =>
    NAV_SECTIONS.map((section) => (
      <div key={section.key}>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.18 }),
            cm.textColor('indigo-400'),
            cm.sp('px', 3),
            cm.sp('mb', 1),
          )}
        >
          {t(
            `ascentSideNav.section.${section.key}` as 'ascentSideNav.section.overview',
            {},
            { defaultValue: section.defaultLabel },
          )}
        </p>
        {section.items.map((item) => {
          const active = activeTo === item.to
          return (
            <Link
              key={item.to}
              to={safeTarget(item.to)}
              aria-current={active ? 'page' : undefined}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.minH({ px: 44 }),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.transition('colors'),
                cm.duration(150),
                active
                  ? cm.cn(cm.bgColor('indigo-500', 20), cm.textColor('white'), cm.shadow('inner'))
                  : cm.cn(
                      cm.textColor('indigo-100', 80),
                      cm.when({ on: 'hover' }).bgColor('surface', 10),
                      cm.when({ on: 'hover' }).textColor('white'),
                    ),
                FOCUS_RING(),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 20 }),
                  active && cm.textColor('sky-300'),
                )}
                style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                {item.icon}
              </span>
              <span className={cm.textTruncate}>
                {t(
                  `ascentSideNav.nav.${item.labelKey}` as 'ascentSideNav.nav.dashboard',
                  {},
                  { defaultValue: item.defaultLabel },
                )}
              </span>
            </Link>
          )
        })}
      </div>
    ))

  const brand = (
    <Link
      to={safeTarget('/dashboard')}
      className={cm.cn(cm.flex({ align: 'center' }), cm.roundedFull, FOCUS_RING())}
    >
      <BrandWordmark as="span" size="sm" />
    </Link>
  )

  // The drawer sits on the dark indigo rail, so its brand uses the inverted
  // wordmark — the same treatment the old MobileNav drawer applied.
  const drawerBrand = (
    <Link
      to={safeTarget('/dashboard')}
      className={cm.cn(cm.flex({ align: 'center' }), cm.roundedFull, FOCUS_RING())}
    >
      <BrandWordmark as="span" size="sm" invert withTagline />
    </Link>
  )

  // One nav element for BOTH mounts — the shell instantiates only the
  // breakpoint's copy, so the links are never in the DOM twice.
  const nav = (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('p', 2))}>
      {renderNavSections()}
    </div>
  )

  const newObjectiveCta = (
    <Link
      to="/objectives/new"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
        cm.minH({ px: 44 }),
        cm.w('full'),
        cm.fontWeight('bold'),
        cm.textSize('sm'),
        cm.cornerRadius('xl'),
        cm.textColor('white'),
        cm.gradientDirection('br'),
        cm.gradientFrom('indigo-500'),
        cm.gradientTo('sky-500'),
        cm.shadow('lg'),
        cm.shadowColor('indigo-500', 30),
        cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
        cm.transition('transform'),
        FOCUS_RING(),
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
      {t('ascentSideNav.newObjective', {}, { defaultValue: 'New objective' })}
    </Link>
  )

  const notificationsButton = (
    <button
      type="button"
      aria-label={t('ascentSideNav.nav.notifications', {}, { defaultValue: 'Notifications' })}
      onClick={() => navigate('/notifications')}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.roundedFull,
        cm.h(11),
        cm.w(11),
        cm.flexShrink(0),
        cm.textColor('on-surface'),
        cm.when({ on: 'hover' }).bgColor('surface-container'),
        FOCUS_RING(),
      )}
    >
      <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')} aria-hidden>
        notifications
      </span>
    </button>
  )

  const searchForm = isDesktop ? (
    <form
      role="search"
      onSubmit={handleSearchSubmit}
      className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}
    >
      <span
        aria-hidden
        className={cm.cn(
          cm.iconGlyphFont,
          cm.position('absolute'),
          cm.offset('left', 3),
          cm.offset('top', '1/2'),
          cm.translateY('-1/2'),
          cm.textColor('on-surface-variant', 60),
          cm.textSize({ px: 20 }),
        )}
      >
        search
      </span>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label={t('dashboardLayout.searchAria', {}, { defaultValue: 'Search objectives' })}
        placeholder={t(
          'dashboardLayout.searchPlaceholder',
          {},
          { defaultValue: 'Search objectives, KRs, people...' },
        )}
        className={cm.cn(
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.w('[clamp(12rem,24vw,28rem)]'),
          cm.sp('pl', 10),
          cm.sp('pr', 4),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('xl'),
          cm.borderStyle('none'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 30),
          cm.outline('none'),
          cm.transition('all'),
        )}
      />
    </form>
  ) : null

  return (
    <ResponsiveAppShell sidebarWidth={260}>
      {/*
        Mobile top bar (<768px): the shell's 44px menu trigger + brand +
        notifications + theme + user menu — the hand-rolled header it
        replaces, one for one. Desktop returns null (mobileOnly).
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={brand}
        actions={
          <>
            {notificationsButton}
            <ThemeToggle />
            <UserMenu />
          </>
        }
      />

      {/*
        Desktop sidebar (>=768px): the sectioned nav + the New Objective CTA
        in the bordered footer row — where AscentSideNav kept it. Null below
        768px — the drawer carries the same nav there.
      */}
      <ResponsiveAppShell.Sidebar footer={newObjectiveCta}>{nav}</ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the shell's APG dialog over the SAME nav
        element. `h-full` restores the full-height left-panel geometry (the
        shared panel ships no height token).
      */}
      <ResponsiveAppShell.Drawer
        header={drawerBrand}
        footer={newObjectiveCta}
        className={cm.cn(
          cm.h('full'),
          cm.textColor('primary-light'),
          cm.bgColor({ var: '--color-nav-bg' }),
        )}
      >
        {nav}
      </ResponsiveAppShell.Drawer>

      {/*
        Content column: on desktop the top bar (brand + search + actions)
        sits above the routed page; on mobile the wrapper passes the shell
        column's Content straight through.
      */}
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
        {isDesktop && (
          <ResponsiveAppShell.TopBar
            brand={brand}
            actions={
              <>
                {searchForm}
                <ThemeToggle />
                <UserMenu />
              </>
            }
          />
        )}
        <ResponsiveAppShell.Content
          className={cm.cn(
            cm.sp('p', 4),
            cm.when({ from: 'md' }).sp('p', 8),
            cm.overflow('hidden', 'x'),
          )}
        >
          <div className={cm.cn(cm.maxW({ px: 1360 }), cm.sp('mx', 'auto'))}>
            <Outlet />
          </div>
        </ResponsiveAppShell.Content>
      </div>
    </ResponsiveAppShell>
  )
}
