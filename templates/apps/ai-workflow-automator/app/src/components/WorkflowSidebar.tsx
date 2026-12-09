/**
 * Dendrite brand sidebar nav — the shared `ResponsiveAppShell` consumes these
 * pieces: `WorkflowBrandBlock` (bolt mark + name + tagline) rides the Sidebar
 * children / Drawer header, `WorkflowNav` is the ONE grouped nav element both
 * the ≥768px Sidebar and the <768px Drawer receive (only the mounted
 * breakpoint instantiates it, so `nav-*` data-mol-ids stay unique), and
 * `WorkflowStatusFooter` fills the Sidebar/Drawer footer.
 *
 * The former hand-rolled `hidden md:flex fixed` aside and the portal-based
 * MobileNavMenu drawer are deleted with the migration.
 */
import { useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
  molId: string
}

interface NavGroup {
  labelKey: string
  defaultLabel: string
  items: NavItem[]
}

/** Nav groups shared by the desktop sidebar and the mobile drawer. */
export const GROUPS: NavGroup[] = [
  {
    labelKey: 'workflowSidebar.workspace',
    defaultLabel: 'Workspace',
    items: [
      {
        to: '/dashboard',
        icon: 'space_dashboard',
        labelKey: 'workflowSidebar.dashboard',
        defaultLabel: 'Dashboard',
        molId: 'nav-dashboard',
      },
      {
        to: '/workflows',
        icon: 'account_tree',
        labelKey: 'workflowSidebar.workflows',
        defaultLabel: 'Workflows',
        molId: 'nav-workflows',
      },
      {
        to: '/executions',
        icon: 'history',
        labelKey: 'workflowSidebar.executions',
        defaultLabel: 'Executions',
        molId: 'nav-executions',
      },
      {
        to: '/templates',
        icon: 'auto_awesome_motion',
        labelKey: 'workflowSidebar.templates',
        defaultLabel: 'Templates',
        molId: 'nav-templates',
      },
    ],
  },
  {
    labelKey: 'workflowSidebar.connect',
    defaultLabel: 'Connect',
    items: [
      {
        to: '/connections',
        icon: 'hub',
        labelKey: 'workflowSidebar.connections',
        defaultLabel: 'Connections',
        molId: 'nav-connections',
      },
      {
        to: '/notifications',
        icon: 'notifications',
        labelKey: 'workflowSidebar.notifications',
        defaultLabel: 'Notifications',
        molId: 'nav-notifications',
      },
    ],
  },
  {
    labelKey: 'workflowSidebar.account',
    defaultLabel: 'Account',
    items: [
      {
        to: '/billing',
        icon: 'credit_card',
        labelKey: 'workflowSidebar.billing',
        defaultLabel: 'Billing',
        molId: 'nav-billing',
      },
      {
        to: '/settings',
        icon: 'settings',
        labelKey: 'workflowSidebar.settings',
        defaultLabel: 'Settings',
        molId: 'nav-settings',
      },
    ],
  },
]

/** Bolt brand mark — the gradient tile shared by the sidebar and the drawer. */
function BoltMark() {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.cornerRadius('xl'),
        cm.shadow('lg'),
        cm.flexShrink(0),
      )}
      style={{
        width: 36,
        height: 36,
        background:
          'linear-gradient(135deg, var(--color-node-trigger), var(--color-node-condition))',
        boxShadow: '0 4px 12px color-mix(in srgb, var(--color-node-trigger) 40%, transparent)',
      }}
    >
      <span
        className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
        style={{ color: 'white', fontVariationSettings: "'FILL' 1" }}
      >
        bolt
      </span>
    </div>
  )
}

/** Brand block: bolt mark + name + tagline. */
export function WorkflowBrandBlock() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3), cm.minW(0))}>
      <BoltMark />
      <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textTruncate)}
          style={{ color: 'var(--color-sidebar-text)', letterSpacing: '-0.01em' }}
        >
          {t('workflowSidebar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
        <span className={cm.textSize('xs')} style={{ color: 'var(--color-sidebar-text-muted)' }}>
          {t('workflowSidebar.tagline', {}, { defaultValue: 'Intelligence in motion' })}
        </span>
      </div>
    </div>
  )
}

/** "All systems running" status row — sidebar/drawer footer. */
export function WorkflowStatusFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
      <span
        className={cm.cornerRadius('full')}
        style={{
          width: 8,
          height: 8,
          background: 'var(--color-sidebar-status-dot)',
          boxShadow: '0 0 12px var(--color-sidebar-status-dot)',
        }}
      />
      <span className={cm.textSize('xs')} style={{ color: 'var(--color-sidebar-text-muted)' }}>
        {t('workflowSidebar.status', {}, { defaultValue: 'All systems running' })}
      </span>
    </div>
  )
}

/**
 * The grouped nav links (Workspace / Connect / Account). Longest-prefix
 * active rule, with `/` lighting Dashboard. One element feeds both shells.
 */
export function WorkflowNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const isActive = (to: string) =>
    to === '/dashboard'
      ? location.pathname === '/' || location.pathname === '/dashboard'
      : location.pathname === to || location.pathname.startsWith(`${to}/`)

  return (
    <div className={cm.sp('p', 3)}>
      {GROUPS.map((group) => (
        <div key={group.labelKey} className={cm.sp('mb', 5)}>
          <div
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('mb', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--color-sidebar-eyebrow)' }}
          >
            {t(group.labelKey, {}, { defaultValue: group.defaultLabel })}
          </div>
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(1))}>
            {group.items.map((item) => {
              const active = isActive(item.to)
              return (
                <li key={item.to}>
                  <SafeLink
                    to={item.to}
                    data-mol-id={item.molId}
                    aria-current={active ? 'page' : undefined}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 3),
                      cm.minH({ px: 40 }),
                      cm.cornerRadius('lg'),
                      cm.transition('colors'),
                      cm.position('relative'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                    style={{
                      color: active
                        ? 'var(--color-sidebar-text)'
                        : 'var(--color-sidebar-text-muted)',
                      background: active ? 'var(--color-sidebar-active-bg)' : 'transparent',
                    }}
                  >
                    {active && (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('left', 0),
                          cm.offset('top', 2),
                          cm.offset('bottom', 2),
                          cm.cornerRadius('default', 'right'),
                        )}
                        style={{ width: 3, background: 'var(--color-sidebar-active-stripe)' }}
                      />
                    )}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'), cm.flexShrink(0))}
                      style={{
                        color: active
                          ? 'var(--color-sidebar-text)'
                          : 'var(--color-sidebar-text-muted)',
                      }}
                    >
                      {item.icon}
                    </span>
                    <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
                  </SafeLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
