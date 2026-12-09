import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/workbooks', icon: 'grid_on', labelKey: 'sidebar.workbooks', defaultLabel: 'Workbooks' },
  {
    to: '/templates',
    icon: 'collections_bookmark',
    labelKey: 'sidebar.templates',
    defaultLabel: 'Templates',
  },
  {
    to: '/automations',
    icon: 'bolt',
    labelKey: 'sidebar.automations',
    defaultLabel: 'Automations',
  },
  {
    to: '/integrations',
    icon: 'extension',
    labelKey: 'sidebar.integrations',
    defaultLabel: 'Integrations',
  },
  {
    to: '/notifications',
    icon: 'notifications',
    labelKey: 'sidebar.notifications',
    defaultLabel: 'Notifications',
  },
  { to: '/team', icon: 'group', labelKey: 'sidebar.team', defaultLabel: 'Team' },
  { to: '/billing', icon: 'credit_card', labelKey: 'sidebar.billing', defaultLabel: 'Billing' },
  { to: '/settings', icon: 'settings', labelKey: 'sidebar.settings', defaultLabel: 'Settings' },
]

function userInitials(name?: string | null, email?: string | null): string {
  const src = (name ?? email ?? '').trim()
  if (!src) return 'ME'
  const parts = src.split(/\s+|[._@-]/).filter(Boolean)
  const a = parts[0]?.[0] ?? ''
  const b = parts[1]?.[0] ?? parts[0]?.[1] ?? ''
  return (a + b).toUpperCase().slice(0, 2) || 'ME'
}

/**
 * The nav links shared by the desktop Sidebar and the mobile Drawer — the
 * shell mounts only the breakpoint's copy, so the links are never duplicated
 * in the DOM. react-router's NavLink sets `aria-current="page"` on the active
 * item, and the shell closes the drawer on navigation, so links carry no
 * onClick close.
 */
function SpreadsheetNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
              cm.duration(200),
              cm.minH({ px: 44 }),
              isActive
                ? cm.cn(
                    cm.bgColor('primary-fixed'),
                    cm.textColor('primary'),
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('primary'),
                    cm.fontWeight('bold'),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )
          }
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
            {item.icon}
          </span>
          <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
        </NavLink>
      ))}
    </>
  )
}

function UserCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ id?: string; name?: string; email?: string }>()
  const displayName = user?.name || user?.email || 'You'
  const role = user?.email
    ? user.email
    : t('sidebar.userRole', {}, { defaultValue: 'Workspace owner' })
  const initials = userInitials(user?.name, user?.email)
  return (
    <NavLink
      to="/profile"
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('px', 3),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container'),
        cm.textColor('on-surface'),
        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
        cm.transition('colors'),
        cm.minH({ px: 44 }),
      )}
    >
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(8),
          cm.h(8),
          cm.cornerRadius('full'),
          cm.bgColor('primary-fixed'),
          cm.textColor('primary'),
          cm.textSize('xs'),
          cm.fontWeight('extrabold'),
          cm.flexShrink(0),
        )}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span className={cm.cn(cm.flex1, cm.minW(0))}>
        <span
          className={cm.cn(
            cm.display('block'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {displayName}
        </span>
        <span
          className={cm.cn(
            cm.display('block'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.textTruncate,
          )}
        >
          {role}
        </span>
      </span>
    </NavLink>
  )
}

interface SignOutButtonProps {
  onSignOut: () => void
}

function SignOutButton({ onSignOut }: SignOutButtonProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={onSignOut}
      aria-label={t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
        cm.sp('px', 3),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.textSize('xs'),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.textColor('on-surface-variant'),
        cm.when({ on: 'hover' }).bgColor('surface-container'),
        cm.when({ on: 'hover' }).textColor('error'),
        cm.transition('colors'),
        cm.minH({ px: 44 }),
        cm.w('full'),
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
        logout
      </span>
      {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
    </button>
  )
}

interface SpreadsheetShellProps {
  /** Routed page content — rendered inside the shell's `<main>` landmark. */
  children: ReactNode
}

/**
 * Calcite workbench shell — the shared `ResponsiveAppShell` composed to this
 * app's shape: a mobile-only top bar (compact brand + profile avatar), a ≥md
 * sidebar whose brand row leads the nav column, a <md dialog drawer carrying
 * the same nav plus the user card + sign out, and one `<main>` for the routed
 * page. The shell owns the breakpoint split, the drawer open state, the menu
 * trigger, focus/Escape/backdrop handling, and the auto-close-on-navigation;
 * this component only supplies nav + brand. Page padding stays inside pages.
 */
export function SpreadsheetShell({ children }: SpreadsheetShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, logout } = useAuth<{ id?: string; name?: string; email?: string }>()
  const initials = userInitials(user?.name, user?.email)

  async function handleSignOut() {
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  const nav = <SpreadsheetNav />

  return (
    <ResponsiveAppShell sidebarWidth="md">
      {/*
        Mobile top bar (<768px) — the desktop brand row lives in the sidebar,
        so this renders only below the breakpoint; the shell renders the menu
        trigger itself.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <NavLink
            to="/workbooks"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
          >
            <BrandWordmark as="span" size="sm" tagline={APP_TAGLINE} />
          </NavLink>
        }
        actions={
          <NavLink
            to="/profile"
            aria-label={t('nav.profile', {}, { defaultValue: 'Profile' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(9),
              cm.h(9),
              cm.cornerRadius('full'),
              cm.bgColor('primary-fixed'),
              cm.textColor('primary'),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.minH({ px: 36 }),
              cm.minW({ px: 36 }),
            )}
          >
            {initials}
          </NavLink>
        }
      />

      {/*
        Desktop sidebar (≥768px). The brand row leads the nav column — the
        shared Sidebar has no header slot, so it rides inside `children`
        (alongside the nav links, inside the shell's `<nav>` landmark).
      */}
      <ResponsiveAppShell.Sidebar
        className={cm.sp('p', 4)}
        footer={
          <>
            <UserCard />
            <SignOutButton onSignOut={handleSignOut} />
          </>
        }
      >
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('px', 2), cm.sp('pb', 4))}
        >
          <BrandWordmark as="span" size="md" tagline={APP_TAGLINE} />
        </div>
        {nav}
      </ResponsiveAppShell.Sidebar>
      {/*
        Mobile drawer (<768px): a full dialog panel (focus trap, Escape,
        backdrop click, body-scroll lock) over the same nav, with the user
        card + sign out in the footer.
      */}
      <ResponsiveAppShell.Drawer
        // The shared panel ships no height token (its content would size it);
        // `h-full` restores the documented full-height left-panel geometry.
        className={cm.h('full')}
        header={<BrandWordmark as="span" size="md" />}
        footer={
          <>
            <UserCard />
            <SignOutButton onSignOut={handleSignOut} />
          </>
        }
      >
        {nav}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content className={cm.flex({ direction: 'col' })}>
        {children}
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
