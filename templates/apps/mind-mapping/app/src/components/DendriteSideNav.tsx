import { Link, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Branded navigation pieces for Dendrite — nav links with active-state border
 * accent, the brand tile + wordmark, and the "New map" CTA.
 *
 * Consumed by the shared `ResponsiveAppShell` (see {@link MindMappingLayout}):
 * the SAME `<DendriteNavLinks />` element goes to both `.Sidebar` (≥768px) and
 * `.Drawer` (<768px) so the two navigations cannot drift — only the mounted
 * breakpoint instantiates it. The shell renders the `<nav>` landmark itself,
 * so the links are a bare block (no wrapper landmark here). The shell also
 * closes the drawer on navigation, so links carry no onClick close.
 *
 * Translated from project-management's DashboardSideNavBar.tsx (sidebar
 * pattern with logo, nav links, active accent, and primary CTA).
 */

/** Shared nav-item list used by BOTH the desktop sidebar and the mobile drawer. */
export function DendriteNavLinks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()

  const navItems = [
    {
      to: '/dashboard',
      icon: 'dashboard',
      label: t('nav.dashboard', {}, { defaultValue: 'Dashboard' }),
    },
    { to: '/maps', icon: 'account_tree', label: t('nav.maps', {}, { defaultValue: 'Maps' }) },
    {
      to: '/templates',
      icon: 'category',
      label: t('nav.templates', {}, { defaultValue: 'Templates' }),
    },
    {
      to: '/notifications',
      icon: 'notifications',
      label: t('settings.notifications', {}, { defaultValue: 'Notifications' }),
    },
    { to: '/profile', icon: 'person', label: t('nav.profile', {}, { defaultValue: 'Profile' }) },
    {
      to: '/settings',
      icon: 'settings',
      label: t('nav.settings', {}, { defaultValue: 'Settings' }),
    },
    { to: '/trash', icon: 'delete_outline', label: t('nav.trash', {}, { defaultValue: 'Trash' }) },
  ]

  const isActive = (to: string) =>
    location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to))

  return (
    <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.sp('px', 3), cm.stack(1))}>
      {navItems.map((item) => {
        const active = isActive(item.to)
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl', 'right'),
              cm.transition('colors'),
              cm.duration(200),
              active
                ? cm.cn(
                    cm.bgColor('primary-container', 40),
                    cm.textColor('on-primary-container'),
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('primary'),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('transparent'),
                  ),
            )}
          >
            <span
              className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <span>{item.label}</span>
          </Link>
        )
      })}
    </div>
  )
}

/** Brand tile + wordmark, shared by the sidebar, the mobile bar and the drawer. */
export function DendriteBrand({ compact = false }: { compact?: boolean }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to="/dashboard"
      className={cm.cn(cm.flex({ align: 'center' }), cm.sp('px', 6), cm.sp('py', 8), cm.gap(3))}
    >
      <BrandWordmark
        as="span"
        size="md"
        tagline={
          !compact ? (
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
              )}
            >
              {t('brand.tagline', {}, { defaultValue: 'Where ideas branch out' })}
            </span>
          ) : undefined
        }
      />
    </Link>
  )
}

/** Primary CTA — pinned to the sidebar footer / drawer footer by the shell. */
export function DendriteNewMapButton() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <button
      type="button"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
        cm.w('full'),
        cm.sp('py', 3),
        cm.fontWeight('bold'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('on-primary'),
        cm.cornerRadius('xl'),
        cm.shadow('lg'),
        cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
        cm.transition('transform'),
      )}
      onClick={() => navigate('/maps?new=1')}
    >
      <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')} aria-hidden="true">
        add
      </span>
      {t('nav.newMap', {}, { defaultValue: 'New map' })}
    </button>
  )
}

export default DendriteNewMapButton
