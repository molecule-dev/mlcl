/**
 * Authenticated shell for the writer pages — the shared `ResponsiveAppShell`
 * with this app's nav, brand/page title, notification count and user menu.
 *
 * The shared shell owns the breakpoint split: the Sidebar mounts only ≥768px,
 * the mobile Drawer (same nav element, full dialog contract — focus trap,
 * Escape/backdrop close, scroll lock) only below it, and the TopBar renders
 * the menu trigger itself. Page padding stays inside the pages via
 * `contentClassName`; the shell's `.Content` is a bare `<main>`.
 */
import { type ReactNode, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
import { UserMenu } from './UserMenu.js'

interface NavItem {
  to: string
  labelKey: string
  defaultLabel: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', labelKey: 'nav.dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/posts', labelKey: 'sideNavBar.myPosts', defaultLabel: 'My Posts', icon: 'description' },
  { to: '/tags', labelKey: 'sideNavBar.categories', defaultLabel: 'Categories', icon: 'category' },
  { to: '/analytics', labelKey: 'nav.analytics', defaultLabel: 'Analytics', icon: 'monitoring' },
  { to: '/comments', labelKey: 'sideNavBar.comments', defaultLabel: 'Comments', icon: 'forum' },
  {
    to: '/notifications',
    labelKey: 'settings.notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/settings', labelKey: 'nav.settings', defaultLabel: 'Settings', icon: 'settings' },
]

/**
 * The nav links, shared by the desktop Sidebar and the mobile Drawer — the
 * shell mounts only the breakpoint's copy, so the `mobile-nav-<path>`
 * data-mol-ids are never duplicated in the DOM. Marking the current item is
 * the consumer's job: exact match, child-prefix match, and the public post
 * route lights "My Posts".
 */
function ShellNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.to ||
          pathname.startsWith(`${item.to}/`) ||
          (item.to === '/posts' && pathname.startsWith('/post/'))
        return (
          <SafeLink
            key={item.to}
            to={item.to}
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
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              isActive
                ? cm.cn(
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('primary'),
                    cm.textColor({ var: '--color-status-published' }),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                  )
                : cm.cn(
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('transparent'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            <span
              className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
          </SafeLink>
        )
      })}
    </>
  )
}

interface NotificationsResponse {
  data?: { id: string }[]
  total?: number
}

interface AppShellProps {
  /** Page title — the TopBar brand (hidden on the editorial `search` pages). */
  title: string
  /** Editorial header: the search field takes the brand slot + ThemeToggle. */
  search?: boolean
  /** Extra page actions (New Tag, …) rendered before the user menu. */
  actions?: ReactNode
  /** Classes for the content `<main>` — page padding lives here. */
  contentClassName?: string
  /** `data-mol-id` for the content `<main>` (fleet locator convention). */
  contentMolId?: string
  children: ReactNode
}

/**
 * The shell every signed-in page composes into — see the module doc.
 *
 * @param props - Title/search/actions chrome plus the page content.
 */
export default function AppShell({
  title,
  search = false,
  actions,
  contentClassName,
  contentMolId,
  children,
}: AppShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { logout, user } = useAuth()
  const [notificationCount, setNotificationCount] = useState<number | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    let cancelled = false
    http
      .get<NotificationsResponse>('/api/notifications')
      .then((res) => {
        if (cancelled) return
        const payload = res.data
        const items = payload?.data ?? []
        const count = typeof payload?.total === 'number' ? payload.total : items.length
        setNotificationCount(count)
      })
      .catch(() => {
        if (!cancelled) setNotificationCount(0)
      })
    return () => {
      cancelled = true
    }
  }, [http, pathname])

  const displayName =
    (user as { name?: string; email?: string } | null)?.name?.trim() ||
    (user as { email?: string } | null)?.email?.trim() ||
    t('nav.editor', {}, { defaultValue: 'Editor' })

  const handleSignOut = async () => {
    await logout()
    navigate('/login')
  }

  // Below-nav identity card + sign out — the same element the desktop
  // sidebar's footer and the drawer's footer mount (one per breakpoint).
  const shellFooter = (
    <>
      <div
        className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 2), cm.sp('px', 2))}
      >
        <div
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.fontWeight('bold'),
          )}
          aria-hidden="true"
        >
          {displayName.charAt(0).toUpperCase()}
        </div>
        <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textTruncate)}>
          {displayName}
        </span>
      </div>
      <button
        type="button"
        data-mol-id="mobile-nav-signout"
        onClick={() => void handleSignOut()}
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 3),
          cm.w('full'),
          cm.minH({ px: 44 }),
          cm.gap(3),
          cm.sp('py', 2.5),
          cm.cornerRadius('lg'),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textAlign('left'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('error'),
          cm.when({ on: 'hover' }).bgColor('error-container', 20),
        )}
      >
        <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')} aria-hidden="true">
          logout
        </span>
        {t('common.logout', {}, { defaultValue: 'Logout' })}
      </button>
    </>
  )

  const nav = <ShellNav />

  // Brand block — the Sidebar's above-nav mount (desktop). The mobile Drawer
  // header carries the same wordmark; only the mounted breakpoint's copy
  // instantiates.
  const brand = (
    <span
      className={cm.cn(
        cm.textSize('2xl'),
        cm.fontFamily('Newsreader'),
        cm.fontWeight('black'),
        cm.textColor('on-background'),
      )}
    >
      {t('sideNavBar.writeflow', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
    </span>
  )

  return (
    // md:flex-wrap = the shell's wrap-bar layout: the TopBar (w-full) carries
    // the per-page title/search + notification bell + actions, which are real
    // per-page desktop chrome — it spans its own full-width row ABOVE the
    // sidebar instead of rendering beside it (which the shell suppresses).
    <ResponsiveAppShell sidebarWidth="md" className={cm.when({ from: 'md' }).flexWrap('wrap')}>
      <ResponsiveAppShell.TopBar
        className={cm.w('full')}
        brand={
          search ? (
            <label className={cm.cn(cm.flex1, cm.w('full'), cm.position('relative'), 'group')}>
              <span className={cm.fvca9358d4}>search</span>
              <input
                type="search"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('pl', 12),
                  cm.sp('pr', 4),
                  cm.textSize('sm'),
                  cm.roundedFull,
                  cm.sp('py', 2.5),
                  cm.bgColor('surface-container'),
                  cm.borderWidth(),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary', undefined, 20),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary', 10),
                  cm.outline('none'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
                )}
                placeholder={t(
                  'topNavBar.searchPlaceholder',
                  {},
                  { defaultValue: 'Search (Cmd+K)' },
                )}
                readOnly
                aria-label={t('common.search', {}, { defaultValue: 'Search' })}
              />
            </label>
          ) : (
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontFamily('serif'),
                cm.italic,
                cm.letterSpacing('tight'),
                cm.textColor('on-background'),
                cm.textTruncate,
              )}
            >
              {title}
            </h2>
          )
        }
        actions={
          <>
            <button
              type="button"
              data-mol-id="topnav-notifications"
              aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
              onClick={() => navigate('/notifications')}
              className={cm.fv7bf6e077}
              data-icon="notifications"
            >
              notifications
              {notificationCount !== null && notificationCount > 0 && (
                <span
                  className={cm.cn(
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.position('absolute'),
                    cm.minW({ px: 18 }),
                    cm.h({ px: 18 }),
                    cm.sp('px', 1),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.offset('top', -0.5),
                    cm.offset('right', -1),
                    cm.bgColor('error'),
                    cm.textColor('on-error'),
                    cm.textSize({ px: 10 }),
                    cm.lineHeight('none'),
                  )}
                  data-mol-id="topnav-notification-count"
                >
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              )}
            </button>
            {search ? <ThemeToggle /> : null}
            {actions}
            <UserMenu dataMolId="topnav-account" />
          </>
        }
      />
      <ResponsiveAppShell.Sidebar footer={shellFooter}>
        <div className={cm.cn(cm.sp('px', 3), cm.sp('py', 3), cm.sp('mb', 2))}>{brand}</div>
        {nav}
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer header={brand} footer={shellFooter}>
        {nav}
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content className={contentClassName} dataMolId={contentMolId}>
        {children}
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export { AppShell }
