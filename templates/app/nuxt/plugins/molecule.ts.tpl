import { defineNuxtPlugin } from 'nuxt/app'
import type { Router as VueRouter } from 'vue-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { setRouter } from '@molecule/app-routing'
import { createVueRouter } from '@molecule/app-routing-vue-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { moleculePlugin } from '@molecule/app-vue'

import { authClient, i18nProvider, themeProvider } from '../bonds/index.js'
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
    signInPath: isBrowser ? '/login' : false,
  })
  if (isBrowser) {
    setRouter(moleculeRouter)
  }

  nuxtApp.vueApp.use(moleculePlugin, {
    auth: authClient,
    i18n: i18nProvider,
    theme: themeProvider,
    http: getHttpClient(),
    storage: getStorageProvider(),
    router: moleculeRouter,
  })
})
