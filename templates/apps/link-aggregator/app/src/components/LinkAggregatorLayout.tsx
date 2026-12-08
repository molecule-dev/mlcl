/**
 * LinkAggregatorLayout — authed page shell, composed from the shared
 * `ResponsiveAppShell` (the shell owns the breakpoint split, the drawer open
 * state, the APG dialog contract, and auto-close-on-navigation).
 *
 * Desktop (≥768px): a 240px left rail (`sidebarWidth="md"`) — brand row,
 * search, primary nav (Feed / Subs / Submit / Saved / Notifications /
 * Settings), and an identity footer (profile avatar, theme toggle, user
 * menu, sign out) — beside a centered editorial column pages fill via
 * `<Outlet />`.
 *
 * Mobile (<768px): the shell mounts the drawer instead — a sticky top bar
 * (44px menu trigger + brand + search / Submit shortcuts) opens a
 * full-dialog slide-over with the SAME nav element; only the mounted
 * breakpoint instantiates it.
 *
 * Previously a hand-rolled two-column shell with a mobile chip nav —
 * migrated to the shared shell family (fleet component-migration loop).
 */
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
}

const NAV: NavItem[] = [
  { to: '/feed', icon: 'home', labelKey: 'feed', defaultLabel: 'Feed' },
  { to: '/subs', icon: 'group', labelKey: 'subs', defaultLabel: 'Subs' },
  { to: '/submit', icon: 'add_link', labelKey: 'submit', defaultLabel: 'Submit' },
  { to: '/saved', icon: 'bookmark', labelKey: 'saved', defaultLabel: 'Saved' },
  { to: '/notifications', icon: 'notifications', labelKey: 'notifications', defaultLabel: 'Inbox' },
]

export function LinkAggregatorLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = search.trim()
    if (!q) return
    navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  const userRecord = user as Record<string, string | undefined> | null
  const userName = userRecord?.name || userRecord?.email || ''
  const userId = (userRecord && typeof userRecord.id === 'string' ? userRecord.id : '') || 'me'

  // Brand row — leads the desktop sidebar's nav children and the drawer's
  // header slot (the shared Sidebar has no header slot).
  const brandBlock = (
    <Link
      to="/feed"
      className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}
      aria-label={APP_NAME}
    >
      <BrandWordmark as="span" />
    </Link>
  )

  // Search — desktop rides the sidebar (the shared TopBar is mobile-only, so
  // the old inline header field has no desktop home there); mobile keeps the
  // /search icon link in the top bar's actions.
  const searchForm = (
    <form
      onSubmit={handleSearch}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 4),
        cm.roundedFull,
        cm.minW(0),
        cm.bgColor('surface-container-low'),
        cm.borderWidth(),
        cm.borderColor('transparent'),
        cm.when({ on: 'focus-within' }).borderColor('primary'),
        cm.when({ on: 'focus-within' }).bgColor('surface-container-lowest'),
        cm.transition('colors'),
      )}
    >
      <span
        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('on-surface-variant'))}
      >
        search
      </span>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t(
          'linkAggregatorLayout.searchPlaceholder',
          {},
          { defaultValue: 'Search links, tags, users…' },
        )}
        className={cm.cn(
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.flexFactor(1),
          cm.minW(0),
          cm.bgColor('transparent'),
          cm.outline('none'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
        )}
        aria-label={t(
          'linkAggregatorLayout.searchAria',
          { appName: APP_NAME },
          { defaultValue: 'Search {{appName}}' },
        )}
      />
    </form>
  )

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same element and only the mounted breakpoint instantiates it; the
  // shell closes the drawer on navigation, so links carry no onClick close.
  // NavLink renders `aria-current="page"` on the active destination.
  const navList = (
    <>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize('xs'),
          cm.sp('px', 3),
          cm.sp('mb', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('linkAggregatorLayout.sectionFeeds', {}, { defaultValue: 'Feeds' })}
      </p>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.transition('colors'),
              isActive
                ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('primary', 5),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )
          }
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{item.icon}</span>
          {t(`linkAggregatorLayout.${item.labelKey}`, {}, { defaultValue: item.defaultLabel })}
        </NavLink>
      ))}
      <hr className={cm.cn(cm.borderColor('outline-variant', undefined, 30), cm.sp('my', 3))} />
      <NavLink
        to="/settings"
        className={({ isActive }) =>
          cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('xl'),
            cm.transition('colors'),
            isActive
              ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('primary', 5),
                  cm.when({ on: 'hover' }).textColor('primary'),
                ),
          )
        }
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>settings</span>
        {t('linkAggregatorLayout.settings', {}, { defaultValue: 'Settings' })}
      </NavLink>
    </>
  )

  // Identity + sign out — the footer of both the desktop sidebar and the
  // drawer. Styled to match the sidebar's editorial design: without the
  // bordered row, ThemeToggle + UserMenu render as bare browser controls
  // bolted onto a styled sidebar.
  const userFooter = (
    <>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('pt', 3),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          <Link
            to={`/users/${userId}`}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(10),
              cm.h(10),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.bgColor('secondary', 15),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).bgColor('secondary', 25),
              cm.transition('colors'),
            )}
            aria-label={t('nav.profile', {}, { defaultValue: 'Profile' })}
          >
            {(userName || 'A').slice(0, 1).toUpperCase()}
          </Link>
          <UserMenu />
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
      <button
        type="button"
        onClick={() => logout()}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.cornerRadius('xl'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).bgColor('error', 5),
          cm.when({ on: 'hover' }).textColor('error'),
          cm.transition('colors'),
          cm.textAlign('left'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>logout</span>
        {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      </button>
    </>
  )

  return (
    <ResponsiveAppShell sidebarWidth="md">
      {/* Mobile top bar (<768px) — the shell renders the 44px menu trigger
          itself; search + Submit ride the actions slot. Desktop has no top
          bar: brand + search + identity live in the sidebar. */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={brandBlock}
        actions={
          <>
            {/* Mobile search — collapses to an icon link on the small top bar. */}
            <Link
              to="/search"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.roundedFull,
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 10),
                cm.transition('colors'),
              )}
              aria-label={t(
                'linkAggregatorLayout.searchAria',
                { appName: APP_NAME },
                { defaultValue: 'Search {{appName}}' },
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>search</span>
            </Link>
            <Link
              to="/submit"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.when({ from: 'sm' }).sp('px', 4),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>add_link</span>
              <span
                className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}
              >
                {t('common.submit', {}, { defaultValue: 'Submit' })}
              </span>
            </Link>
            <ThemeToggle />
            <UserMenu />
          </>
        }
      />

      {/* Desktop rail (≥768px) — brand + search lead the nav children (the
          shared Sidebar has no header slot). */}
      <ResponsiveAppShell.Sidebar
        className={cm.sp('p', 5)}
        footer={userFooter}
        navLabel={t('linkAggregatorLayout.mobileNav', {}, { defaultValue: 'Primary' })}
      >
        {brandBlock}
        <div className={cm.sp('mt', 2)}>{searchForm}</div>
        {navList}
      </ResponsiveAppShell.Sidebar>

      {/* Mobile drawer (<768px) — same nav element, full dialog contract
          (focus trap, Escape/backdrop close, body-scroll lock). */}
      <ResponsiveAppShell.Drawer
        className={cm.cn(cm.h('full'), cm.sp('p', 5))}
        header={brandBlock}
        footer={userFooter}
        navLabel={t('linkAggregatorLayout.mobileNav', {}, { defaultValue: 'Primary' })}
      >
        {navList}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('px', 4),
          cm.sp('py', 6),
          cm.maxW('4xl'),
        )}
      >
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default LinkAggregatorLayout
