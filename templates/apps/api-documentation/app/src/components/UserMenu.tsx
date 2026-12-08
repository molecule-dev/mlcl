import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import {
  UserMenuPopover,
  UserMenuPopoverPanel,
  UserMenuPopoverSignOut,
  UserMenuPopoverTrigger,
} from '@molecule/app-ui-react'

/**
 * Sidebar-resident account card — composes the shared `UserMenuPopover`
 * family (inline popover that auto-dismisses on route change, `popstate`,
 * outside click, and `Escape`).
 */
export function UserMenu({ className }: { className?: string }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navItemClass = cm.cn(
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.display('block'),
    cm.cornerRadius('md'),
    cm.when({ on: 'hover' }).bgColor('surface-container'),
  )
  return (
    <UserMenuPopover
      guestName={t('userMenu.guestName', {}, { defaultValue: 'Developer' })}
      className={className}
    >
      <UserMenuPopoverTrigger />
      <UserMenuPopoverPanel
        className={cm.cn(
          cm.sp('p', 5),
          cm.offset('left', 0),
          cm.w(72),
          cm.bgColor('surface-container-low'),
          cm.shadow('lg'),
        )}
      >
        <Link to="/settings" className={navItemClass}>
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </Link>
        <Link to="/settings/api-keys" className={navItemClass}>
          {t('userMenu.apiKeys', {}, { defaultValue: 'API keys' })}
        </Link>
        <UserMenuPopoverSignOut />
      </UserMenuPopoverPanel>
    </UserMenuPopover>
  )
}

export default UserMenu
