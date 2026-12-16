{{#feature settings}}
import { A } from '@solidjs/router'
import { lazy, Show, Suspense } from 'solid-js'

import { useAuth, useLocation, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-solid'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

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
  const cm = getClassMap()
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()
  const onAuthPage = (): boolean => isAuthPath(location().pathname)
  return (
    <Show
      when={isAuthenticated()}
      fallback={
        <Show when={!onAuthPage()}>
          <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
            <A
              href="/login"
              class={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
              data-mol-id="log-in"
            >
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
        </Show>
      }
    >
      <MoleculeUserMenu>
        <UserMenuPanel />
      </MoleculeUserMenu>
    </Show>
  )
}
{{/feature}}
{{^feature settings}}
import { A } from '@solidjs/router'
import { createSignal, Show } from 'solid-js'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useLocation, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-solid'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

/**
 * Header account controls: Log in / Sign up links on non-auth public pages for signed-out
 * visitors (omitted on auth pages where the form already renders them), and the signed-in user's
 * name plus a Log out button when authenticated. A settings page and drawer come with the settings
 * panel package (`npx mlcl add @molecule/app-settings-panel-solid --inject`).
 */
export function UserMenu() {
  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const location = useLocation()
  const { t } = useTranslation()
  const [loggingOut, setLoggingOut] = createSignal(false)
  const onAuthPage = (): boolean => isAuthPath(location().pathname)
  const displayName = () => {
    const current = user()
    return current?.name?.trim() || current?.username?.trim() || current?.email?.trim()
  }
  const handleLogout = async (): Promise<void> => {
    if (loggingOut()) return
    setLoggingOut(true)
    try {
      await logout()
    } catch (_error) {
      // Logout failure keeps the control interactive so the user can retry.
    } finally {
      setLoggingOut(false)
    }
  }
  return (
    <Show
      when={isAuthenticated()}
      fallback={
        <Show when={!onAuthPage()}>
          <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
            <A
              href="/login"
              class={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
              data-mol-id="log-in"
            >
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
        </Show>
      }
    >
      <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
        <Show when={displayName()}>
          <span class={cm.cn(cm.textSize('sm'), cm.textMuted)} data-mol-id="user-display-name">
            {displayName()}
          </span>
        </Show>
        <Button
          variant="outline"
          size="sm"
          data-mol-id="log-out"
          disabled={loggingOut()}
          onClick={() => void handleLogout()}
        >
          {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
        </Button>
      </div>
    </Show>
  )
}
{{/feature}}
