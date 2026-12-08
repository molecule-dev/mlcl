/**
 * Authed/public app shell — the SHARED `ResponsiveAppShell` compound from
 * `@molecule/app-ui-react`, replacing the nine per-screen hand-rolled
 * sidebars, the eight top-bar clones, and the hand-rolled MobileNavMenu
 * drawer they each carried (the per-screen variants hardcoded their active
 * item, CSS-hid the sidebar below `md`, and drifted in styling).
 *
 * The shell owns the breakpoint split (768px, one chrome mounted per
 * breakpoint): the desktop Sidebar and the mobile Drawer (full APG dialog —
 * focus trap, Escape/backdrop close, scroll lock, auto-close on navigation)
 * receive the SAME nav element, and the mobile-only menu trigger is rendered
 * by the shell's TopBar itself. Active highlighting is derived from the route
 * (longest prefix) instead of being hardcoded per screen.
 *
 * `sidebar={false}` composes the public/marketing shape (top bar + drawer
 * only — no sidebar).
 */
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, useIsDesktop } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { UserMenu } from './UserMenu.js'

export interface MobileNavItem {
  to: string
  label: string
  icon?: string
}

/** The app-level nav every page shares — one source of truth for both shells. */
export function useMainNavItems(): MobileNavItem[] {
  const { t } = useTranslation()
  return [
    { to: '/', label: t('nav.dashboard', {}, { defaultValue: 'Dashboard' }), icon: 'dashboard' },
    { to: '/bots', label: t('nav.myBots', {}, { defaultValue: 'My Bots' }), icon: 'smart_toy' },
    {
      to: '/knowledge-base',
      label: t('nav.knowledgeBase', {}, { defaultValue: 'Knowledge Base' }),
      icon: 'storage',
    },
    {
      to: '/test-chat',
      label: t('nav.testChat', {}, { defaultValue: 'Test Chat' }),
      icon: 'forum',
    },
    {
      to: '/integrations',
      label: t('nav.integrations', {}, { defaultValue: 'Integrations' }),
      icon: 'extension',
    },
    {
      to: '/settings',
      label: t('nav.settings', {}, { defaultValue: 'Settings' }),
      icon: 'settings',
    },
  ]
}

function isActivePath(pathname: string, to: string): boolean {
  if (to === '/') return pathname === '/'
  return pathname === to || pathname.startsWith(`${to}/`)
}

/** Brand block — link home, shared by the top bar, sidebar, and drawer. */
function BrandLink() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to="/"
      data-mol-id="nav-brand"
      className={cm.cn(
        cm.textSize('lg'),
        cm.fontWeight('bold'),
        cm.textColor('foreground'),
        cm.textTruncate,
        cm.letterSpacing('tight'),
      )}
    >
      {t('topNavBar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}} AI' })}
    </Link>
  )
}

/** Signed-in user card — the sidebar/drawer footer row. */
function UserCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ name?: string; email?: string }>()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center' }),
        cm.sp('p', 3),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('xl'),
        cm.gap(3),
        cm.w('full'),
      )}
    >
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w(8),
          cm.h(8),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.flexShrink(0),
          cm.bgColor('surface-container-highest'),
          cm.textColor('on-surface-variant'),
        )}
        aria-hidden="true"
      >
        <span className={cm.cn('material-symbols-outlined')} data-icon="person">
          person
        </span>
      </div>
      <div className={cm.cn(cm.overflow('hidden'), cm.minW(0))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {user?.name || user?.email || t('userMenu.guestName', {}, { defaultValue: 'Account' })}
        </p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          {user?.name && user?.email
            ? user.email
            : t('sideNavBar.userRole', {}, { defaultValue: 'Pro Architect' })}
        </p>
      </div>
    </div>
  )
}

export interface AppShellProps {
  /**
   * Render the desktop sidebar (and the drawer with it). `false` composes the
   * public/marketing shape — top bar + drawer, no sidebar.
   */
  sidebar?: boolean
  /** Leading content after the brand in the top bar (page title, search…). */
  leading?: ReactNode
  /** Trailing actions. Defaults to the Test link + Deploy link + UserMenu. */
  actions?: ReactNode
  /** Extra classes on the shell root (page canvas, dark theme). */
  className?: string
  /** Extra classes on the content `<main>`. */
  contentClassName?: string
  children: ReactNode
}

export function AppShell({
  sidebar = true,
  leading,
  actions,
  className,
  contentClassName,
  children,
}: AppShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navItems = useMainNavItems()

  const navAriaLabel = t('mobileNav.drawerLabel', {}, { defaultValue: 'Main navigation' })

  // One nav element for BOTH mounts — the shell instantiates only the
  // breakpoint's copy, so the links are never in the DOM twice.
  const nav = (
    <nav aria-label={navAriaLabel} className={cm.cn(cm.flex1, cm.stack(1), cm.sp('px', 2))}>
      {navItems.map((item) => {
        const active = isActivePath(pathname, item.to)
        return (
          <Link
            key={item.to}
            to={item.to}
            data-mol-id={`nav-${item.to === '/' ? 'dashboard' : item.to.slice(1).replace(/\//g, '-')}`}
            aria-current={active ? 'page' : undefined}
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 3),
              cm.textSize('sm'),
              cm.fontWeight(active ? 'bold' : 'medium'),
              cm.minH({ px: 44 }),
              cm.gap(3),
              cm.cornerRadius('xl'),
              cm.transition('colors'),
              active
                ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  ),
            )}
          >
            {item.icon && (
              <span
                className={cm.cn(cm.iconGlyphFont, cm.flexShrink(0))}
                data-icon={item.icon}
                aria-hidden="true"
              >
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )

  const defaultActions = (
    <>
      <Link
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 1.5),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).bgColor('primary', 5),
          cm.cornerRadius('lg'),
          cm.transition('all'),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('block'),
        )}
        to="/test-chat"
      >
        {t('topNavBar.test', {}, { defaultValue: 'Test' })}
      </Link>
      <Link
        className={cm.cn(
          cm.sp('px', 5),
          cm.sp('py', 1.5),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.gradientDirection('r'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
          cm.cornerRadius('lg'),
          cm.shadow('sm'),
          cm.when({ on: 'hover' }).shadow('md'),
          cm.transition('all'),
        )}
        to="/bots"
      >
        {t('topNavBar.deploy', {}, { defaultValue: 'Deploy' })}
      </Link>
      <UserMenu />
    </>
  )

  // The shell's TopBar is mobile-only: a non-mobileOnly TopBar becomes a
  // squeezed flex-row COLUMN on desktop (the shared shell's documented
  // composition is mobileOnly + desktop chrome elsewhere). On desktop the
  // brand + leading + actions render as the content column's header strip —
  // only one copy mounts per breakpoint.
  const isDesktop = useIsDesktop()
  const desktopStrip = isDesktop ? (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        cm.sp('px', 6),
        cm.h(14),
        cm.flexShrink(0),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 10),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4), cm.minW(0))}>
        <BrandLink />
        {leading}
      </div>
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4), cm.flexShrink(0))}>
        {actions ?? defaultActions}
      </div>
    </div>
  ) : null

  return (
    <ResponsiveAppShell sidebarWidth={240} className={className}>
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4), cm.minW(0))}>
            <BrandLink />
            {leading}
          </div>
        }
        className={cm.cn(cm.bgColor('surface', 80), cm.backdropBlur('xl'))}
        actions={actions ?? defaultActions}
      />

      {sidebar ? (
        <ResponsiveAppShell.Sidebar
          navLabel={navAriaLabel}
          dataMolId="app-sidebar"
          className={cm.cn(
            cm.bgColor('surface-secondary'),
            cm.borderColor('border', undefined, 20),
            cm.borderWidth(undefined, 'right'),
          )}
          footer={<UserCard />}
        >
          {nav}
        </ResponsiveAppShell.Sidebar>
      ) : null}

      {/*
        Mobile drawer — the SAME nav element (shell-owned APG dialog). On
        public pages (no sidebar) it is the only nav surface on mobile.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navAriaLabel}
        header={<BrandLink />}
        footer={<UserCard />}
        className={cm.cn(cm.h('full'), cm.bgColor('surface'))}
      >
        {nav}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content className={contentClassName}>
        {desktopStrip}
        {children}
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
