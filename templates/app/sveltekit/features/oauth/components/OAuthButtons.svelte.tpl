<script lang="ts">
  import { oauthConfig } from '#lib/config.js'
  import { onMount } from 'svelte'

  import { OAuthButtons as MoleculeOAuthButtons } from '@molecule/app-auth-ui-svelte'

  // Mount OAuth buttons after hydration so SSR never inspects window.location for
  // OAuth callbacks and client hydration matches the server-rendered DOM cleanly.
  let mounted = $state(false)
  onMount(() => {
    mounted = true
  })
</script>

<!--
  Thin wrapper around the shared `OAuthButtons` that injects this app's
  `oauthConfig` (`src/lib/config.ts`). The shared package handles the
  "or continue with" divider, the brand logos, the accessibility labels, and
  the callback half of the flow (`?code&state` on the page it is mounted on).
-->
{#if mounted}
  <MoleculeOAuthButtons {oauthConfig} />
{/if}
