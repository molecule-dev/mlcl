{{#feature settings}}
import { lazy, Suspense } from 'solid-js'

import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-solid'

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
import { A } from '@solidjs/router'
import { Show } from 'solid-js'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-solid'

/**
 * Header account controls: Log in / Sign up links for signed-out visitors, and the signed-in
 * user's name plus a Log out button when authenticated. A settings page and drawer come with
 * the settings panel package (`npx mlcl add @molecule/app-settings-panel-solid --inject`).
 */
export function UserMenu() {
  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const { t } = useTranslation()
  const displayName = () => {
    const current = user()
    return current?.name?.trim() || current?.username?.trim() || current?.email?.trim()
  }
  return (
    <Show
      when={isAuthenticated()}
      fallback={
        <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
          <A href="/login" class={cm.button({ variant: 'ghost', size: 'sm' })} data-mol-id="log-in">
            {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
          </A>
          <A
            href="/signup"
            class={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}
            data-mol-id="sign-up"
          >
            {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
          </A>
        </div>
      }
    >
      <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
        <Show when={displayName()}>
          <span class={cm.cn(cm.textSize('sm'), cm.textMuted)} data-mol-id="user-display-name">
            {displayName()}
          </span>
        </Show>
        <Button variant="ghost" size="sm" data-mol-id="log-out" onClick={() => void logout()}>
          {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
        </Button>
      </div>
    </Show>
  )
}
{{/feature}}
