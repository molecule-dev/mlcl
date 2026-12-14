<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import { AppHeader } from '@molecule/app-header-svelte'
  import { useAuth, useLocation, useTranslation } from '@molecule/app-svelte'

  import UserMenu from './UserMenu.svelte'

  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const { t } = useTranslation()
</script>

<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper injects the app's branding, primary
     navigation, and the user menu. -->
<AppHeader
  appName={APP_NAME}
  logoSize={LOGO_SIZE}
  navigation={$isAuthenticated
    ? {
        label: t('appShell.primaryNav'),
        links: {
          '/': {
            children: t('nav.dashboard'),
            'aria-current': $location.pathname === '/' ? 'page' : undefined,
          },
        },
      }
    : undefined}
>
  {#snippet userMenu()}
    <UserMenu />
  {/snippet}
</AppHeader>
