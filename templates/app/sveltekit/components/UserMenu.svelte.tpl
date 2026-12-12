{{#feature settings}}
<script lang="ts">
  import { UserMenu as MoleculeUserMenu } from '@molecule/app-ui-svelte'
</script>

<!--
  The settings panel is split out of the entry: it loads and mounts only when
  the user opens the drawer (the drawer Modal renders its content only while
  open), and it is the heaviest thing the app shell can pull in — account,
  auth, billing, devices and notifications sections plus their translation
  bundles.
-->
<MoleculeUserMenu>
  {#await import('./SettingsPanel.svelte') then { default: SettingsPanel }}
    <SettingsPanel />
  {/await}
</MoleculeUserMenu>
{{/feature}}
{{^feature settings}}
<script lang="ts">
  import type { UserProfile } from '@molecule/app-auth'
  import { Link, useAuth, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button } from '@molecule/app-ui-svelte'

  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const { t } = useTranslation()
  const displayName = $derived(
    $user?.name?.trim() || $user?.username?.trim() || $user?.email?.trim(),
  )
</script>

<!--
  Header account controls: Log in / Sign up links for signed-out visitors, and the signed-in
  user's name plus a Log out button when authenticated. A settings page and drawer come with
  the settings panel package (`npx mlcl add @molecule/app-settings-panel-svelte --inject`).
-->
{#if !$isAuthenticated}
  <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
    <Link to="/login" class={cm.button({ variant: 'ghost', size: 'sm' })} data-mol-id="log-in">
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
{:else}
  <div class={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
    {#if displayName}
      <span class={cm.cn(cm.textSize('sm'), cm.textMuted)} data-mol-id="user-display-name">
        {displayName}
      </span>
    {/if}
    <Button variant="ghost" size="sm" data-mol-id="log-out" onClick={() => void logout()}>
      {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
    </Button>
  </div>
{/if}
{{/feature}}
