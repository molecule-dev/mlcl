<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import { AppHeader } from '@molecule/app-header-svelte'
{{#feature auth}}
  import { useAuth, useLocation, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'

  import UserMenu from './UserMenu.svelte'
{{/feature}}
{{^feature auth}}
  import { useLocation, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
{{/feature}}

  const cm = getClassMap()
  const location = useLocation()
{{#feature auth}}
  const { isAuthenticated } = useAuth()
{{/feature}}
  const { t } = useTranslation()
</script>

{{#feature auth}}
<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper injects the app's branding, primary
     navigation, and the user menu. -->
<AppHeader
  appName={APP_NAME}
  logoSize={LOGO_SIZE}
  navigation={$isAuthenticated
    ? {
        label: t('appShell.primaryNav'),
        listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'md' }),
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
{{/feature}}
{{^feature auth}}
<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper injects the app's branding and primary
     navigation. -->
<AppHeader
  appName={APP_NAME}
  logoSize={LOGO_SIZE}
  navigation={{
    label: t('appShell.primaryNav'),
    listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'md' }),
    links: {
      '/': {
        children: t('nav.dashboard'),
        'aria-current': $location.pathname === '/' ? 'page' : undefined,
      },
    },
  }}
/>
{{/feature}}
