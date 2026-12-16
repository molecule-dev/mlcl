<script lang="ts">
  import '../index.css'
  import '../theme.css'
{{#feature auth}}
  import { authClient, i18nProvider, themeProvider } from '#lib/bonds/index.js'
  import { createSsrAuthClient, ensureProviders, initializeAuth } from '#lib/providers.js'
{{/feature}}
{{^feature auth}}
  import { i18nProvider, themeProvider } from '#lib/bonds/index.js'
  import { ensureProviders } from '#lib/providers.js'
{{/feature}}
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { navigating, page } from '$app/state'
{{#feature auth}}
  import { onMount, type Snippet } from 'svelte'
{{/feature}}
{{^feature auth}}
  import type { Snippet } from 'svelte'
{{/feature}}

  import { getClient as getHttpClient } from '@molecule/app-http'
  import { setRouter } from '@molecule/app-routing'
  import { createSvelteKitNavigation, createSvelteKitRouter } from '@molecule/app-routing-sveltekit'
  import { getProvider as getStorageProvider } from '@molecule/app-storage'
  import { setMoleculeContext } from '@molecule/app-svelte'

{{#feature auth}}
  import RouteAccess from '../components/RouteAccess.svelte'
{{/feature}}
{{^feature auth}}
  import AppLayout from '../components/AppLayout.svelte'
{{/feature}}

  let { children }: { children: Snippet } = $props()

  const isBrowser = typeof window !== 'undefined'

  ensureProviders()

  // One molecule Router over SvelteKit's navigation: `useRouter()` from
  // @molecule/app-svelte and every molecule package that calls `getRouter()`
  // navigate through it. Only bond the global singleton and 401 redirect listener
  // in the browser so concurrent SSR requests stay isolated.
  const router = createSvelteKitRouter(
    createSvelteKitNavigation({ goto, page, navigating, rootHref: resolve('/') }),
{{#feature auth}}
    { signInPath: isBrowser ? '/login' : false },
{{/feature}}
{{^feature auth}}
    { signInPath: false },
{{/feature}}
  )
  if (isBrowser) setRouter(router)

{{#feature auth}}
  // Wire the bonded providers ONCE, at the root, so every route and component
  // below reads the same clients. During SSR, pass an isolated inert AuthClient
  // so no session state can ever leak through the shared client singleton.
  setMoleculeContext({
    auth: isBrowser ? authClient : createSsrAuthClient(),
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router,
  })

  // Start client-side session restoration after hydration so the initial client
  // render matches the server-rendered HTML with zero hydration warnings.
  onMount(() => {
    initializeAuth()
  })
{{/feature}}
{{^feature auth}}
  // Wire the bonded providers ONCE, at the root, so every route and component
  // below reads the same clients.
  setMoleculeContext({
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router,
  })
{{/feature}}
</script>

{{#feature auth}}
<RouteAccess>
  {@render children()}
</RouteAccess>
{{/feature}}
{{^feature auth}}
<AppLayout>
  {@render children()}
</AppLayout>
{{/feature}}
