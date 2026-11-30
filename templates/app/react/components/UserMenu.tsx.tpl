{{#feature settings}}
import { lazy, Suspense } from 'react'

import { UserMenu as MoleculeUserMenu, usePanelClose } from '@molecule/app-ui-react'

// The settings panel is split out of the entry: it mounts only when the user
// opens the drawer, and it is the heaviest thing the app shell can pull in
// (account, auth, billing, devices and notifications sections plus their
// translation bundles). A static import here ships all of that on every page.
const SettingsPanel = lazy(() =>
  import('./SettingsPanel.js').then((m) => ({ default: m.SettingsPanel })),
)

// Rendered inside MoleculeUserMenu's drawer, so it can read the drawer's close
// callback via usePanelClose() (no onClose prop-threading from the trigger).
function UserMenuPanel() {
  return (
    <Suspense fallback={null}>
      <SettingsPanel onClose={usePanelClose()} />
    </Suspense>
  )
}

export function UserMenu() {
  return (
    <MoleculeUserMenu>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
{{/feature}}
{{^feature settings}}
import { useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-react'

/**
 * Header account controls: Log in / Sign up links for signed-out visitors, and a Log out button
 * when signed in. A settings page and drawer come with the settings panel package
 * (`npx mlcl add @molecule/app-settings-panel-react --inject`).
 */
export function UserMenu() {
  const cm = getClassMap()
  const { isAuthenticated, logout } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  if (!isAuthenticated) {
    return (
      <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
        <Button variant="ghost" size="sm" data-mol-id="log-in" onClick={() => navigate('/login')}>
          {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
        </Button>
        <Button
          variant="solid"
          color="primary"
          size="sm"
          data-mol-id="sign-up"
          onClick={() => navigate('/signup')}
        >
          {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
        </Button>
      </div>
    )
  }
  return (
    <Button variant="ghost" size="sm" data-mol-id="log-out" onClick={() => void logout()}>
      {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
    </Button>
  )
}
{{/feature}}
