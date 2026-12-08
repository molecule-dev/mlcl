import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-react'

/**
 * UserMenu trigger in the Simmer top bar.
 *
 * Fleet-standard shared `UserMenu` from @molecule/app-ui-react — a 'user'
 * icon button (data-mol-id="user-menu") that opens a drawer panel with the
 * signed-in user's identity, a Settings link, and a sign-out button. Panel
 * content dismisses the drawer via `usePanelClose()`.
 */
export function UserMenu() {
  return (
    <MoleculeUserMenu>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}

function UserMenuPanel() {
  const onClose = usePanelClose()
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth<UserProfile>()

  return (
    <div className={cm.cn(cm.sp('p', 5), cm.spaceBetween(4, 'vertical'), cm.w(72))}>
      <header
        className={cm.cn(
          cm.sp('pb', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline', undefined, 30),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {user?.name ?? t('userMenu.guestName', {}, { defaultValue: 'Your account' })}
        </p>
        {user?.email ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {user.email}
          </p>
        ) : null}
      </header>
      <nav
        className={cm.cn(cm.spaceBetween(1, 'vertical'))}
        aria-label={t('userMenu.navLabel', {}, { defaultValue: 'Account menu' })}
      >
        <Link
          to="/settings"
          onClick={onClose}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('primary-container', 50),
            cm.transition('colors'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </Link>
        <Link
          to="/recipes"
          onClick={onClose}
          data-mol-id="user-menu-recipes"
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('primary-container', 50),
            cm.transition('colors'),
          )}
        >
          {t('simmer.nav.recipes', {}, { defaultValue: 'Recipes' })}
        </Link>
      </nav>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await logout()
          onClose()
        }}
      >
        {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      </Button>
    </div>
  )
}
