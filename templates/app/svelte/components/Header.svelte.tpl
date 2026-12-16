<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import { AppHeader } from '@molecule/app-header-svelte'
{{#feature auth}}

  import UserMenu from './UserMenu.svelte'
{{/feature}}
</script>

{{#feature auth}}
<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper only injects the app's branding and the
     user menu. -->
<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE}>
  {#snippet userMenu()}
    <UserMenu />
  {/snippet}
</AppHeader>
{{/feature}}
{{^feature auth}}
<!-- The logo <img>, brand link and fixed positioning all render inside the
     shared AppHeader; this wrapper only injects the app's branding. -->
<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} />
{{/feature}}
