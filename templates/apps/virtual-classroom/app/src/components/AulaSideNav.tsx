import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Building blocks for the shared `ResponsiveAppShell` — brand block, nav
 * links, and the weekly-quota footer card. The layout hands the SAME nav
 * element to `ResponsiveAppShell.Sidebar` (≥768px) and `.Drawer` (<768px),
 * so only the mounted breakpoint instantiates it and the nav `data-mol-id`s
 * never duplicate in the DOM.
 *
 * Formerly a self-contained fixed sidebar + mobile drawer (backdrop div,
 * off-canvas transforms, Escape handler, close button, open/onClose props);
 * the shell owns all of that now.
 */
type NavItem = {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
  matches: (path: string) => boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    icon: 'dashboard',
    labelKey: 'aulaSideNav.dashboard',
    defaultLabel: 'Dashboard',
    matches: (p) => p === '/' || p === '/dashboard',
  },
  {
    to: '/courses',
    icon: 'school',
    labelKey: 'aulaSideNav.courses',
    defaultLabel: 'Courses',
    matches: (p) => p === '/courses' || p.startsWith('/courses/'),
  },
  {
    to: '/assignments',
    icon: 'assignment',
    labelKey: 'aulaSideNav.assignments',
    defaultLabel: 'Assignments',
    matches: (p) => p.startsWith('/assignments'),
  },
  {
    to: '/calendar',
    icon: 'calendar_month',
    labelKey: 'aulaSideNav.calendar',
    defaultLabel: 'Calendar',
    matches: (p) => p.startsWith('/calendar'),
  },
  {
    to: '/grades',
    icon: 'grade',
    labelKey: 'aulaSideNav.grades',
    defaultLabel: 'Grades',
    matches: (p) => p.startsWith('/grades'),
  },
  {
    to: '/notifications',
    icon: 'notifications',
    labelKey: 'aulaSideNav.notifications',
    defaultLabel: 'Notifications',
    matches: (p) => p.startsWith('/notifications'),
  },
  {
    to: '/settings',
    icon: 'settings',
    labelKey: 'aulaSideNav.settings',
    defaultLabel: 'Settings',
    matches: (p) => p.startsWith('/settings'),
  },
]

/**
 * Brand block — gradient mark + app name, with the tagline unless `compact`
 * (the mobile top bar slot). Links home like the old sidebar brand row.
 */
export function AulaBrand({ compact = false }: { compact?: boolean }) {
  const cm = getClassMap()
  return (
    <Link to="/dashboard" className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
      <BrandWordmark as="span" size="lg" withTagline={!compact} />
    </Link>
  )
}

/**
 * The nav links — handed to BOTH shell surfaces (`ResponsiveAppShell.Sidebar`
 * and `.Drawer`); only the mounted breakpoint instantiates it. The shell
 * closes the drawer on navigation, so the links no longer carry an onClick.
 */
export function AulaNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  const itemBase = cm.cn(
    cm.flex({ align: 'center', gap: 3 }),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('xl'),
    cm.transition('all'),
    cm.duration(200),
  )
  const itemInactive = cm.cn(
    itemBase,
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
  )
  const itemActive = cm.cn(
    itemBase,
    cm.fontWeight('semibold'),
    cm.bgColor('primary-container'),
    cm.textColor('on-primary-container'),
    cm.shadow('sm'),
  )

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const isActive = item.matches(pathname)
        return (
          <Link
            key={item.to}
            to={item.to}
            className={isActive ? itemActive : itemInactive}
            data-mol-id={`nav-${item.icon}`}
            aria-current={isActive ? 'page' : undefined}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
              style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              {item.icon}
            </span>
            <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
          </Link>
        )
      })}
    </>
  )
}

/**
 * Per-week class-quota progress card — the shell surfaces' `footer` slot
 * (below the `<nav>` landmark on the Sidebar; the Drawer's bordered footer).
 */
export function AulaNavFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.cornerRadius('2xl'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-container'),
        cm.gradientTo('secondary-container', 60),
        cm.textColor('on-primary-container'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 2))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.opacity(80),
          )}
        >
          {t('aulaSideNav.weeklyClasses', {}, { defaultValue: 'This week' })}
        </span>
        <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'))}>
          {t(
            'aulaSideNav.weeklyClassesCount',
            { done: 7, total: 12 },
            { defaultValue: '{{done}} / {{total}}' },
          )}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.w('full'),
          cm.roundedFull,
          cm.h(2),
          cm.bgColor('surface', 30),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.h('full'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
          )}
          style={{ width: '58%' }}
        ></div>
      </div>
      <p
        className={cm.cn(cm.textSize('xs'), cm.sp('mt', 3), cm.opacity(90), cm.lineHeight('snug'))}
      >
        {t(
          'aulaSideNav.weeklyHelp',
          {},
          { defaultValue: "You're on track to finish this week's lessons. Keep going!" },
        )}
      </p>
    </div>
  )
}
