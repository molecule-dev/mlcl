import { defineNuxtPlugin } from 'nuxt/app'
import type { Router as VueRouter } from 'vue-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { setRouter } from '@molecule/app-routing'
import { createVueRouter } from '@molecule/app-routing-vue-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { moleculePlugin } from '@molecule/app-vue'

{{#feature auth}}
import { authClient, i18nProvider, themeProvider } from '../bonds/index.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, themeProvider } from '../bonds/index.js'
{{/feature}}
import { ensureProviders } from '../main.js'

export default defineNuxtPlugin((nuxtApp) => {
  ensureProviders()

  const isBrowser = typeof window !== 'undefined'
  const vueRouter = nuxtApp.$router as VueRouter
  // Reuse `@molecule/app-routing-vue-router` directly over Nuxt's built-in Vue Router.
  // Disable the global 401 listener on SSR so per-request routers never leak listeners
  // onto the shared HTTP client singleton, and only bond the global router on the client.
  const moleculeRouter = createVueRouter({
    router: vueRouter,
{{#feature auth}}
    signInPath: isBrowser ? '/login' : false,
{{/feature}}
{{^feature auth}}
    signInPath: false,
{{/feature}}
  })
  if (isBrowser) {
    setRouter(moleculeRouter)
  }

  nuxtApp.vueApp.use(moleculePlugin, {
{{#feature auth}}
    auth: authClient,
{{/feature}}
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router: moleculeRouter,
  })
})
