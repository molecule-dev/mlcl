<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import { AppHeader } from '@molecule/app-header-svelte'
  import { useLocation, useTranslation } from '@molecule/app-svelte'

  import UserMenu from './UserMenu.svelte'

  const location = useLocation()
  const { t } = useTranslation()
</script>

<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper injects the app's branding, primary
     navigation, and the user menu. -->
<AppHeader
  appName={APP_NAME}
  logoSize={LOGO_SIZE}
  navigation={{
    label: t('appShell.primaryNav'),
    links: {
      '/': {
        children: t('nav.dashboard'),
        'aria-current': $location.pathname === '/' ? 'page' : undefined,
      },
    },
  }}
>
  {#snippet userMenu()}
    <UserMenu />
  {/snippet}
</AppHeader>
