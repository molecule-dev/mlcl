import './index.css'
import './theme.css'
import { createApp, defineComponent, h } from 'vue'
import { createRouter, createWebHistory, RouterLink } from 'vue-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { setRouter } from '@molecule/app-routing'
import { createVueRouter } from '@molecule/app-routing-vue-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { getClassMap } from '@molecule/app-ui'
import { moleculePlugin, useTranslation } from '@molecule/app-vue'

import App from './App.vue'
{{#feature auth}}
import { authClient, i18nProvider, setupProviders, themeProvider } from './bonds/index.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, setupProviders, themeProvider } from './bonds/index.js'
{{/feature}}
import AppLayout from './components/AppLayout.vue'
{{#feature footer}}
import About from './pages/About.vue'
{{/feature}}
{{#feature emails}}
import ForgotPassword from './pages/ForgotPassword.vue'
{{/feature}}
import Home from './pages/Home.vue'
{{#feature auth}}
import Login from './pages/Login.vue'
{{/feature}}
{{#feature payments}}
import PlanUpdated from './pages/PlanUpdated.vue'
{{/feature}}
{{#feature emails}}
import ResetPassword from './pages/ResetPassword.vue'
{{/feature}}
{{#feature settings}}
import Settings from './pages/Settings.vue'
{{/feature}}
{{#feature auth}}
import Signup from './pages/Signup.vue'
{{/feature}}

// Pages are imported STATICALLY, and that is a measured decision, not an
// oversight. Route-level splitting was tried here and made this scaffold
// slower: every page is small (the whole page set is ~165 KB of source, about
// 45 KB gzip), while a lazy page costs a serial chunk request after the entry
// executes, and — when that chunk resolves after the route has already begun
// rendering — the first paint of the page waits on it anyway. Measured with
{{#feature auth}}
// 150 ms added latency per request: 10-sample cold TTI 402 → 688 ms, warm
// navigation 372 → 512 ms, 5 → 18 requests. A full document load can land on
// ANY route here (a deep link, or a session restored from storage by
// `authClient.initialize()`), so no page can be moved off the first-paint path
// safely. Keep new routes static too. The weight that does leave the entry —
// 79 companion locale dictionaries, the analytics SDK, the service worker's
// precache — is the part with a measured gain; see the `UserMenu` drawer for
// the one interaction-only split that is still worth it. The access policy
// lives in components/AuthGuard.ts.
{{/feature}}
{{^feature auth}}
// 150 ms added latency per request: 10-sample cold TTI 402 → 688 ms, warm
// navigation 372 → 512 ms, 5 → 18 requests. A full document load can land on
// ANY route here (a deep link), so no page can be moved off the first-paint
// path safely. Keep new routes static too. The weight that does leave the
// entry — 79 companion locale dictionaries, the analytics SDK, the service
// worker's precache — is the part with a measured gain.
{{/feature}}
setupProviders()

const NotFound = defineComponent({
  name: 'NotFound',
  setup() {
    const cm = getClassMap()
    const { t } = useTranslation()
    return () =>
      h('section', { class: cm.cn(cm.textCenter, cm.sp('py', 12)) }, [
        h(
          'h1',
          { class: cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4)) },
          t('notFound.title'),
        ),
        h(RouterLink, { to: '/', class: cm.link }, () => t('common.goBack')),
      ])
  },
})

const router = createRouter({
  history: createWebHistory(),
  routes: [
{{#feature auth}}
    { path: '/login', component: Login },
    { path: '/signup', component: Signup },
{{/feature}}
{{#feature emails}}
    { path: '/forgot-password', component: ForgotPassword },
    { path: '/reset-password', component: ResetPassword },
{{/feature}}
    {
      path: '/',
      component: AppLayout,
{{#feature footer}}
      children: [
        { path: '', component: Home },
        { path: 'about', component: About },
{{#feature settings}}
        { path: 'settings', component: Settings },
{{/feature}}
{{#feature payments}}
        { path: 'plan-updated', component: PlanUpdated },
{{/feature}}
      ],
{{/feature}}
{{^feature footer}}
{{#feature settings}}
      children: [
        { path: '', component: Home },
        { path: 'settings', component: Settings },
{{#feature payments}}
        { path: 'plan-updated', component: PlanUpdated },
{{/feature}}
      ],
{{/feature}}
{{^feature settings}}
{{#feature payments}}
      children: [
        { path: '', component: Home },
        { path: 'plan-updated', component: PlanUpdated },
      ],
{{/feature}}
{{^feature payments}}
      children: [{ path: '', component: Home }],
{{/feature}}
{{/feature}}
{{/feature}}
    },
    { path: '/:pathMatch(.*)*', component: NotFound },
  ],
})

// One molecule Router over this Vue Router: `useRouter()` from @molecule/app-vue and
// every molecule package that calls `getRouter()` navigate through it (SPA navigation,
// the entry's state and key kept), as React's `BrowserRouter` does.
{{#feature auth}}
const moleculeRouter = createVueRouter({ router })
{{/feature}}
{{^feature auth}}
const moleculeRouter = createVueRouter({ router, signInPath: false })
{{/feature}}
setRouter(moleculeRouter)

const app = createApp(App)

app.use(moleculePlugin, {
{{#feature auth}}
  auth: authClient,
{{/feature}}
  i18n: i18nProvider,
  theme: themeProvider,
  http: getHttpClient(),
  storage: getStorageProvider(),
  router: moleculeRouter,
})

app.use(router)

{{#feature auth}}
// Restore the stored session before the first page renders. A rejected restore
// needs no handling here: the client keeps the stored token on a network/5xx
// failure, settles its status as 'unavailable', and publishes that through the
// auth store — AuthGuard and every page read the status, not this promise — so
// nothing is lost by not reporting it twice.
authClient.initialize().catch((_error) => {
  // Intentionally ignored: the failure is already published as auth status.
})
{{/feature}}

app.mount('#root')
