import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'
import { UserMenu } from './UserMenu.js'

/**
 * Authenticated app shell — the shared `ResponsiveAppShell`, composed the
 * fleet-canonical way: the brand leads the desktop Sidebar, the mobile-only
 * TopBar carries the menu trigger (rendered by the shell) plus the unread
 * badge and user menu, and the SAME nav element is passed to `.Sidebar` and
 * `.Drawer` so only the mounted breakpoint's copy ever instantiates (no
 * duplicate nav landmarks or `nav-*` data-mol-ids). The drawer is the
 * shell's full APG dialog: focus trap, Escape/backdrop close, scroll lock,
 * auto-close on navigation — the former hand-rolled hamburger + drawer
 * state + backdrop button is deleted with it. Translated visual treatment
 * from lms/StudentLayout.tsx (sidebar + topbar pattern) through ClassMap so
 * it inherits the Chalk palette via theme tokens (no hardcoded colors).
 */
export function StudentPortalLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ id?: string; name?: string; email?: string }>()
  const http = useHttpClient()
  const [gpa, setGpa] = useState<number | null>(null)
  const [unreadMessages, setUnreadMessages] = useState(0)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.all([
      http.get('/api/grades/gpa').then((r) => unwrapSingle<{ gpa?: number }>(r)),
      http
        .get('/api/messages')
        .then((r) => unwrapList<{ read_at?: string | null; recipient_id: string }>(r)),
    ])
      .then(([gpaRes, msgs]) => {
        if (cancelled) return
        if (gpaRes && typeof gpaRes.gpa === 'number') setGpa(gpaRes.gpa)
        const unread = msgs.filter((m) => !m.read_at && m.recipient_id === user.id).length
        setUnreadMessages(unread)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, user])

  const navItems = [
    {
      to: '/dashboard',
      icon: 'dashboard',
      label: t('nav.dashboard', {}, { defaultValue: 'Dashboard' }),
      end: true,
    },
    {
      to: '/schedule',
      icon: 'event',
      label: t('nav.schedule', {}, { defaultValue: 'Schedule' }),
      end: false,
    },
    {
      to: '/grades',
      icon: 'grade',
      label: t('nav.grades', {}, { defaultValue: 'Grades' }),
      end: false,
    },
    {
      to: '/assignments',
      icon: 'assignment',
      label: t('nav.assignments', {}, { defaultValue: 'Assignments' }),
      end: false,
    },
    {
      to: '/calendar',
      icon: 'calendar_month',
      label: t('nav.calendar', {}, { defaultValue: 'Calendar' }),
      end: false,
    },
    {
      to: '/attendance',
      icon: 'how_to_reg',
      label: t('nav.attendance', {}, { defaultValue: 'Attendance' }),
      end: false,
    },
    {
      to: '/messages',
      icon: 'forum',
      label: t('nav.messages', {}, { defaultValue: 'Messages' }),
      end: false,
    },
    {
      to: '/notifications',
      icon: 'notifications',
      label: t('settings.notifications', {}, { defaultValue: 'Notifications' }),
      end: false,
    },
    {
      to: '/settings',
      icon: 'settings',
      label: t('nav.settings', {}, { defaultValue: 'Settings' }),
      end: false,
    },
  ] as const

  const navLinkClass = (isActive: boolean) =>
    cm.cn(
      cm.flex({ align: 'center', gap: 'sm' }),
      cm.sp('px', 4),
      cm.sp('py', 2),
      cm.textSize('sm'),
      cm.cornerRadius('lg', 'right'),
      cm.borderWidth(4, 'left'),
      cm.transition('colors'),
      isActive
        ? cm.cn(
            cm.borderColor('primary'),
            cm.bgColor('primary', 10),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
          )
        : cm.cn(
            cm.borderColor('transparent'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
          ),
    )

  // ONE nav element for both breakpoints — the Sidebar (≥768px) and the
  // Drawer (<768px) each render it, but only the mounted breakpoint's copy
  // instantiates. react-router's NavLink sets `aria-current="page"` on the
  // active link.
  const nav = (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flex1)}>
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          data-mol-id={`nav-${item.to.replace(/\//g, '-').replace(/^-/, '')}`}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xl'))}
            aria-hidden="true"
          >
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </div>
  )

  // Brand — leads the desktop sidebar, rides in the mobile-only TopBar and
  // the Drawer header. Breakpoint-exclusive mounts, so never duplicated.
  const brand = (
    <NavLink to="/dashboard" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
      <BrandWordmark as="span" />
    </NavLink>
  )

  const gpaCard = (
    <div
      className={cm.cn(
        cm.sp('mt', 4),
        cm.sp('p', 4),
        cm.cornerRadius('2xl'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary', 80),
        cm.textColor('on-primary'),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.opacity(80),
        )}
      >
        {t('nav.statusEyebrow', {}, { defaultValue: 'Term GPA' })}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.sp('mt', 1),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
        )}
      >
        {gpa != null ? gpa.toFixed(2) : '—'}
      </p>
      <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.opacity(80))}>
        {t('nav.statusSubtext', {}, { defaultValue: 'Honor roll · Spring term' })}
      </p>
    </div>
  )

  // Desktop user row — re-homed from the old fixed top bar into the sidebar
  // footer (the shared Sidebar has no header slot). The border-t separator
  // + hover-styled menu wrapper keep the chrome from rendering as bare
  // controls bolted onto the styled sidebar.
  const sidebarUser = (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('mt', 4),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 40),
        cm.sp('pt', 3),
      )}
    >
      {unreadMessages > 0 && (
        <NavLink
          to="/messages"
          data-mol-id="topbar-notifications"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('full'),
            cm.bgColor('error', 10),
            cm.fontWeight('bold'),
            cm.textColor('error'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
            aria-hidden="true"
          >
            notifications_active
          </span>
          <span>
            {t('common.countNew', { count: unreadMessages }, { defaultValue: '{{count}} new' })}
          </span>
        </NavLink>
      )}
      <div className={cm.cn(cm.flex1, cm.minW(0), cm.lineHeight('tight'))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {user?.name || user?.email || t('topbar.guestName', {}, { defaultValue: 'Student' })}
        </p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          {user?.id
            ? t(
                'topbar.studentTag',
                { id: user.id.slice(0, 6) },
                { defaultValue: 'Student · #{{id}}' },
              )
            : t('topbar.studentRole', {}, { defaultValue: 'Student' })}
        </p>
      </div>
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
  )

  return (
    <ResponsiveAppShell sidebarWidth="lg" dataMolId="student-portal-layout">
      {/*
        Mobile top bar (<768px): brand + the drawer menu trigger (rendered by
        the shell when a Drawer is composed), plus the unread badge and user
        menu. Desktop returns null — the sidebar carries the chrome there.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={brand}
        actions={
          <>
            {unreadMessages > 0 && (
              <NavLink
                to="/messages"
                data-mol-id="topbar-notifications"
                aria-label={t('nav.unreadMessages', {}, { defaultValue: 'Unread messages' })}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.roundedFull,
                  cm.bgColor('error', 10),
                  cm.textColor('error'),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined', cm.textSize('lg'))}
                  aria-hidden="true"
                >
                  notifications_active
                </span>
              </NavLink>
            )}
            <UserMenu />
          </>
        }
      />

      <ResponsiveAppShell.Sidebar
        dataMolId="student-portal-sidebar"
        className={cm.sp('p', 5)}
        footer={
          <>
            {sidebarUser}
            {gpaCard}
          </>
        }
      >
        <div className={cm.cn(cm.sp('mb', 8))}>{brand}</div>
        {nav}
      </ResponsiveAppShell.Sidebar>

      <ResponsiveAppShell.Drawer header={brand} footer={gpaCard}>
        {nav}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content
        dataMolId="student-portal-main"
        className={cm.cn(
          cm.sp('px', 3),
          cm.when({ from: 'md' }).sp('px', 8),
          cm.sp('pb', 12),
          cm.sp('pt', 6),
        )}
      >
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default StudentPortalLayout
