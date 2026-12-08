/**
 * InternalAnnouncementsLayout — auth'd page shell, composed from the shared
 * `ResponsiveAppShell` (the shell owns the breakpoint split, the drawer open
 * state, the APG dialog contract, and auto-close-on-navigation).
 *
 * Desktop (≥768px): a 280px left rail (`sidebarWidth={280}`) — Herald
 * wordmark + tagline → primary nav → channels section with unread counts →
 * user/sign-out footer — beside a centered single-column content area
 * (max 920px) per DESIGN.md feed rhythm.
 *
 * Mobile (<768px): the shell mounts the drawer instead — a sticky top bar
 * (menu trigger + wordmark + theme toggle) opens a full-dialog slide-over
 * with the SAME nav element; only the mounted breakpoint instantiates it.
 *
 * Translated from forum/ForumLayout (left-rail + nav + sign-out footer)
 * and the DESIGN.md sidebar specification.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import {
  type ApiAcknowledgment,
  type ApiAnnouncement,
  type ApiCategory,
  categoryColor,
  categorySlug,
} from '../lib/announcements.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
  matchPrefix?: string
  exact?: boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/feed',
    icon: 'campaign',
    labelKey: 'layout.feed',
    defaultLabel: 'Feed',
    matchPrefix: '/announcement/',
  },
  {
    to: '/compose',
    icon: 'edit_square',
    labelKey: 'layout.compose',
    defaultLabel: 'New announcement',
  },
  {
    to: '/my-acknowledgments',
    icon: 'task_alt',
    labelKey: 'layout.myAcks',
    defaultLabel: 'My acknowledgments',
  },
  {
    to: '/notifications',
    icon: 'notifications',
    labelKey: 'layout.notifications',
    defaultLabel: 'Notifications',
  },
  { to: '/search', icon: 'search', labelKey: 'layout.search', defaultLabel: 'Search' },
  { to: '/people', icon: 'groups', labelKey: 'layout.people', defaultLabel: 'People' },
  { to: '/analytics', icon: 'monitoring', labelKey: 'layout.analytics', defaultLabel: 'Analytics' },
]

const PROFILE_ITEMS: NavItem[] = [
  { to: '/profile', icon: 'account_circle', labelKey: 'layout.profile', defaultLabel: 'Profile' },
  { to: '/settings', icon: 'settings', labelKey: 'layout.settings', defaultLabel: 'Settings' },
]

function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.to) return true
  if (item.matchPrefix && pathname.startsWith(item.matchPrefix)) return true
  return false
}

interface SidebarChannel {
  id: string
  slug: string
  name: string
  icon: string
  color: string
  unread: number
}

export function InternalAnnouncementsLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const { logout, user } = useAuth<{ id?: string; name?: string; email?: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()

  const handleSignOut = async () => {
    await logout()
    navigate('/login')
  }

  // Live sidebar channels: real categories from /api/categories with the
  // unread badge computed from announcements the current user has not yet
  // acknowledged. Fresh signup → all badges read 0, not the previous
  // hardcoded {3,1,2,…} placeholder counts which lied to the user.
  const [channels, setChannels] = useState<SidebarChannel[]>([])
  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get<ApiCategory[]>('/categories'),
      http.get<ApiAnnouncement[]>('/announcements'),
      http.get<ApiAcknowledgment[]>('/announcements/me/acknowledgments'),
    ])
      .then(([catsR, annsR, acksR]) => {
        if (cancelled) return
        const cats = Array.isArray(catsR.data) ? catsR.data : []
        const anns = Array.isArray(annsR.data) ? annsR.data : []
        const acks = Array.isArray(acksR.data) ? acksR.data : []
        const ackedSet = new Set(acks.map((a) => a.announcement_id))
        const myId = user?.id ?? null
        setChannels(
          cats.map((c) => {
            const unread = anns.filter(
              (a) =>
                a.category_id === c.id &&
                a.status === 'published' &&
                a.requires_acknowledgment &&
                !ackedSet.has(a.id) &&
                a.author_id !== myId,
            ).length
            return {
              id: c.id,
              slug: categorySlug(c),
              name: c.name,
              icon: c.icon ?? 'tag',
              color: categoryColor(c),
              unread,
            }
          }),
        )
      })
      .catch(() => {
        if (!cancelled) setChannels([])
      })
    return () => {
      cancelled = true
    }
  }, [http, user?.id, pathname])

  const activeChannelSlug = useMemo(() => searchParams.get('channel'), [searchParams])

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
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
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
  // The shell wraps these children in its own <nav> landmark.
  const navList = (
    <>
      {NAV_ITEMS.map(renderItem)}

      <div className={cm.cn(cm.sp('mt', 4), cm.sp('mb', 2))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('px', 3),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('layout.channelsTitle', {}, { defaultValue: 'Channels' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col' }))}>
        {channels.map((c) => {
          const href = `/feed?channel=${c.slug}`
          const active = pathname === '/feed' && activeChannelSlug === c.slug
          return (
            <Link
              key={c.slug}
              to={href}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.bgColor('primary-container', 20),
                      cm.textColor('primary'),
                      cm.fontWeight('semibold'),
                    )
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.flexShrink(0))}
                style={{ color: c.color }}
                aria-hidden="true"
              >
                {c.icon}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.flexFactor(1),
                  cm.textTruncate,
                )}
              >
                {c.name}
              </span>
              {c.unread > 0 && (
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.minW({ px: 18 }),
                    cm.h({ px: 18 }),
                    cm.sp('px', 1),
                  )}
                  style={{
                    backgroundColor: 'var(--mol-color-primary, var(--color-priority-normal))',
                    color: 'var(--mol-color-surface)',
                  }}
                >
                  {c.unread}
                </span>
              )}
            </Link>
          )
        })}
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 4),
          cm.sp('pt', 4),
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        {PROFILE_ITEMS.map(renderItem)}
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
            backgroundColor:
              'var(--color-priority-normal-light, var(--color-priority-normal-light))',
            color: 'var(--color-priority-normal, var(--color-priority-normal))',
          }}
          aria-hidden="true"
        >
          {(user?.name ?? user?.email ?? 'C').slice(0, 1).toUpperCase()}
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
            {user?.name ?? t('layout.guestName', {}, { defaultValue: 'Team member' })}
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
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.flex1,
            cm.fontWeight('semibold'),
            cm.cornerRadius('lg'),
            cm.textAlign('left'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('error'),
            cm.when({ on: 'hover' }).bgColor('error', 10),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>logout</span>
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
        {/* Styled cells so the menu + toggle don't render as bare browser
            controls inside the styled footer row (fleet chrome pattern). */}
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          <UserMenu side="left" />
        </div>
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          <ThemeToggle />
        </div>
      </div>
    </>
  )

  // Brand row — leads the desktop sidebar's nav children and the drawer's
  // header slot (the shared Sidebar has no header slot).
  const brandBlock = (
    <Link to="/feed" className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('mb', 6))}>
      <BrandWordmark as="span" withTagline />
    </Link>
  )

  return (
    <ResponsiveAppShell sidebarWidth={280}>
      {/* Mobile top bar (<768px) — the shell renders the menu trigger itself;
          the wordmark and theme toggle ride along as before. */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <Link
            to="/feed"
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.letterSpacing('tight'))}
            style={{ color: 'var(--mol-color-primary, var(--color-priority-normal))' }}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        }
        actions={<ThemeToggle />}
      />

      {/* Desktop rail (≥768px) — unchanged 280px sidebar. */}
      <ResponsiveAppShell.Sidebar className={cm.sp('p', 5)} footer={userFooter}>
        {brandBlock}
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
        className={cm.cn(cm.sp('px', 6), cm.sp('py', 8), cm.maxW({ px: 920 }), cm.sp('mx', 'auto'))}
      >
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default InternalAnnouncementsLayout
