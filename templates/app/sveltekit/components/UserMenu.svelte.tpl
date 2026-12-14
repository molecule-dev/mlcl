{{#feature settings}}
<script lang="ts">
  import { Link, useAuth, useLocation, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { UserMenu as MoleculeUserMenu } from '@molecule/app-ui-svelte'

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

  const cm = getClassMap()
  const { isAuthenticated } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()
  const onAuthPage = $derived(isAuthPath($location.pathname))
</script>

<!--
  The settings panel is split out of the entry: it loads and mounts only when
  the user opens the drawer (the drawer Modal renders its content only while
  open), and it is the heaviest thing the app shell can pull in — account,
  auth, billing, devices and notifications sections plus their translation
  bundles.
-->
{#if $isAuthenticated}
  <MoleculeUserMenu>
    {#await import('./SettingsPanel.svelte') then { default: SettingsPanel }}
      <SettingsPanel />
    {/await}
  </MoleculeUserMenu>
{:else if !onAuthPage}
  <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
    <Link
      to="/login"
      class={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
      data-mol-id="log-in"
    >
      {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
    </Link>
    <Link
      to="/signup"
      class={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}
      data-mol-id="sign-up"
    >
      {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
    </Link>
  </div>
{/if}
{{/feature}}
{{^feature settings}}
<script lang="ts">
  import type { UserProfile } from '@molecule/app-auth'
  import { Link, useAuth, useLocation, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button } from '@molecule/app-ui-svelte'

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

  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const location = useLocation()
  const { t } = useTranslation()
  let loggingOut = $state(false)
  const onAuthPage = $derived(isAuthPath($location.pathname))
  const displayName = $derived(
    $user?.name?.trim() || $user?.username?.trim() || $user?.email?.trim(),
  )

  async function handleLogout(): Promise<void> {
    if (loggingOut) return
    loggingOut = true
    try {
      await logout()
    } catch (_error) {
      // Logout failure keeps the control interactive so the user can retry.
    } finally {
      loggingOut = false
    }
  }
</script>

<!--
  Header account controls: Log in / Sign up links on non-auth public pages for signed-out
  visitors (omitted on auth pages where the form already renders them), and the signed-in user's
  name plus a Log out button when authenticated. A settings page and drawer come with the settings
  panel package (`npx mlcl add @molecule/app-settings-panel-svelte --inject`).
-->
{#if !$isAuthenticated}
  {#if !onAuthPage}
    <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
      <Link
        to="/login"
        class={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
        data-mol-id="log-in"
      >
        {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
      </Link>
      <Link
        to="/signup"
        class={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}
        data-mol-id="sign-up"
      >
        {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
      </Link>
    </div>
  {/if}
{:else}
  <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
    {#if displayName}
      <span class={cm.cn(cm.textSize('sm'), cm.textMuted)} data-mol-id="user-display-name">
        {displayName}
      </span>
    {/if}
    <Button
      variant="outline"
      size="sm"
      data-mol-id="log-out"
      disabled={loggingOut}
      onClick={() => void handleLogout()}
    >
      {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
    </Button>
  </div>
{/if}
{{/feature}}
