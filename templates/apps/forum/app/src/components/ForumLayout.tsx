/**
 * ForumLayout — auth'd page shell, composed from the shared
 * `ResponsiveAppShell` (the shell owns the breakpoint split, the drawer open
 * state, the APG dialog contract, and auto-close-on-navigation).
 *
 * Desktop (≥768px): a 240px left sidebar (`sidebarWidth="md"`) — brand row,
 * nav (Feed / Categories / Search / Notifications / Compose / Mod +
 * Profile / Settings), and the identity/sign-out footer — beside a centered
 * content column (max-width 1120px) that pages fill via `<Outlet />`.
 *
 * Mobile (<768px): the shell mounts the drawer instead — a sticky top bar
 * (menu trigger + brand + compose shortcut) opens a full-dialog slide-over
 * with the SAME nav element; only the mounted breakpoint instantiates it.
 */
import { Link, Outlet, useLocation, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
  matchPrefix?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/feed', icon: 'home', labelKey: 'forumLayout.feed', defaultLabel: 'Feed' },
  {
    to: '/categories',
    icon: 'workspaces',
    labelKey: 'forumLayout.categories',
    defaultLabel: 'Categories',
    matchPrefix: '/c/',
  },
  { to: '/search', icon: 'search', labelKey: 'forumLayout.search', defaultLabel: 'Search' },
  {
    to: '/notifications',
    icon: 'notifications',
    labelKey: 'forumLayout.notifications',
    defaultLabel: 'Notifications',
  },
  {
    to: '/compose',
    icon: 'edit_square',
    labelKey: 'forumLayout.compose',
    defaultLabel: 'New post',
  },
  { to: '/mod', icon: 'shield', labelKey: 'forumLayout.modQueue', defaultLabel: 'Mod queue' },
]

const SETTINGS_NAV_ITEM: NavItem = {
  to: '/settings',
  icon: 'settings',
  labelKey: 'forumLayout.settings',
  defaultLabel: 'Settings',
}

function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.to) return true
  if (item.matchPrefix && pathname.startsWith(item.matchPrefix)) return true
  return false
}

export function ForumLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const { logout, user } = useAuth<{
    id?: string
    name?: string
    email?: string
    username?: string | null
  }>()
  const navigate = useNavigate()

  // Profile nav item — resolve to the actual signed-in user. The API's
  // profiles endpoint accepts username, full UUID, or short id-prefix; we
  // pass the username when present (cleaner URLs) and fall back to the
  // 8-char id prefix that ThreadView/ThreadRow link with so the same row
  // is reachable from any reference.
  const profileHandle = (user?.username ?? user?.id?.slice(0, 8) ?? '') as string
  const profileItem: NavItem = {
    to: profileHandle ? `/u/${encodeURIComponent(profileHandle)}` : '/settings',
    icon: 'account_circle',
    labelKey: 'forumLayout.profile',
    defaultLabel: 'Profile',
    matchPrefix: '/u/',
  }

  const handleSignOut = async () => {
    await logout()
    navigate('/login')
  }

  // Brand row — leads the desktop sidebar's nav children and the drawer's
  // header slot (the shared Sidebar has no header, per the Meridian pattern).
  const brandBlock = (
    <Link to="/feed" className={cm.cn(cm.flex({ direction: 'col' }))}>
      <BrandWordmark as="span" withTagline />
    </Link>
  )

  const renderItem = (item: NavItem) => {
    const active = isActive(pathname, item)
    return (
      <Link
        key={item.to}
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.gap(3),
          cm.sp('py', 2.5),
          cm.cornerRadius('lg'),
          cm.transition('colors'),
          cm.borderWidth(4, 'left'),
          active
            ? cm.cn(
                cm.borderColor('primary'),
                cm.bgColor('primary-container', 20),
                cm.textColor('primary'),
                cm.fontWeight('semibold'),
              )
            : cm.cn(
                cm.borderColor('transparent'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              ),
        )}
      >
        <span className={cm.cn('material-symbols-outlined', cm.textSize('xl'))} aria-hidden="true">
          {item.icon}
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight(active ? 'semibold' : 'medium'),
            cm.letterSpacing('wide'),
          )}
        >
          {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
        </span>
      </Link>
    )
  }

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same element and only the mounted breakpoint instantiates it; the
  // shell closes the drawer on navigation, so links carry no onClick close.
  const navList = (
    <>
      {NAV_ITEMS.map(renderItem)}
      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.sp('pt', 4),
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        {[profileItem, SETTINGS_NAV_ITEM].map(renderItem)}
      </div>
    </>
  )

  // Identity card + sign out — the footer of both the desktop sidebar and
  // the drawer (the shell provides the border + padding row).
  const userFooter = (
    <>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('px', 2))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.textSize('sm'),
          )}
          style={{
            backgroundColor: 'var(--color-primary-light, var(--color-pinned-light))',
            color: 'var(--color-primary, var(--color-pinned))',
          }}
          aria-hidden="true"
        >
          {(user?.name ?? user?.email ?? APP_NAME).slice(0, 1).toUpperCase()}
        </span>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.flexFactor(1))}>
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {user?.name ?? t('status.member', {}, { defaultValue: 'Member' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textTruncate,
              cm.textColor('on-surface-variant'),
            )}
          >
            {user?.email ?? ''}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void handleSignOut()}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.w('full'),
          cm.fontWeight('semibold'),
          cm.cornerRadius('lg'),
          cm.textAlign('left'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('error'),
          cm.when({ on: 'hover' }).bgColor('error', 10),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn('material-symbols-outlined', cm.textSize('base'))}>logout</span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
        </span>
      </button>
    </>
  )

  return (
    <ResponsiveAppShell sidebarWidth="md">
      {/* Mobile top bar (<768px) — the shell renders the menu trigger itself;
          the compose shortcut rides in the actions slot. */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <Link
            to="/feed"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        }
        actions={
          <Link
            to="/compose"
            data-mol-id="mobile-compose-shortcut"
            aria-label={t('forumLayout.compose', {}, { defaultValue: 'New post' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('xl'))}
              aria-hidden="true"
            >
              edit_square
            </span>
          </Link>
        }
      />

      {/* Desktop sidebar (≥768px) — brand row rides inside the nav children
          (the shared Sidebar has no header slot). */}
      <ResponsiveAppShell.Sidebar className={cm.sp('p', 5)} footer={userFooter}>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('mb', 8))}>{brandBlock}</div>
        {navList}
      </ResponsiveAppShell.Sidebar>

      {/* Mobile drawer (<768px) — same nav element, full dialog contract
          (focus trap, Escape/backdrop close, body-scroll lock). */}
      <ResponsiveAppShell.Drawer
        className={cm.cn(cm.h('full'), cm.sp('p', 5))}
        header={brandBlock}
        footer={userFooter}
      >
        {navList}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 5),
          cm.when({ from: 'md' }).sp('px', 6),
          cm.when({ from: 'md' }).sp('py', 8),
          cm.maxW({ px: 1120 }),
          cm.sp('mx', 'auto'),
        )}
      >
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default ForumLayout
