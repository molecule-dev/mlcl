import type { ReactNode } from 'react'
import { Link, useRoutes } from 'react-router'
import { getClient as getHttpClient } from '@molecule/app-http'
import { MoleculeProvider, useTranslation } from '@molecule/app-react'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { getClassMap } from '@molecule/app-ui'
{{#feature auth}}
import { authClient, i18nProvider, themeProvider } from './bonds/index.js'
import type { AppRoute } from './components/AuthGuard.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, themeProvider } from './bonds/index.js'
import type { AppRoute } from './components/AppLayout.js'
{{/feature}}
{{#feature footer}}
import { About } from './pages/About.js'
{{/feature}}
{{#feature emails}}
import { ForgotPassword } from './pages/ForgotPassword.js'
import { ResetPassword } from './pages/ResetPassword.js'
{{/feature}}
import { Home } from './pages/Home.js'
{{#feature auth}}
import { Login } from './pages/Login.js'
{{/feature}}
{{#feature payments}}
import { PlanUpdated } from './pages/PlanUpdated.js'
{{/feature}}
{{#feature settings}}
import { Settings } from './pages/Settings.js'
{{/feature}}
{{#feature auth}}
import { Signup } from './pages/Signup.js'
{{/feature}}

// Pages are imported STATICALLY, and that is a measured decision, not an
// oversight. Route-level splitting was tried here and made this scaffold
// slower: every page is small (the whole page set is ~165 KB of source, about
// 45 KB gzip), while a `lazy()` page costs a serial chunk request after the
// entry executes, and — when that chunk resolves after React has already
// committed the Suspense fallback — React then holds the commit until
// `globalMostRecentFallbackTime + 300 ms` (SUSPENSE_FALLBACK_THROTTLE in
// react-dom). Measured with 150 ms added latency per request: 10-sample cold
// TTI 402 → 688 ms, warm navigation 372 → 512 ms, 5 → 18 requests. A full
// document load can land on ANY route here, so no page can be moved off the
// first-paint path safely. Keep new routes static too. The weight that does
// leave the entry — 79 companion locale dictionaries, the analytics SDK, the
// service worker's precache — is the part with a measured gain.
//
{{#feature auth}}
// bootstrap.tsx mounts the browser router outside AppRoot and AppLayout and RouteAccess
// inside AppRoot's providers. Keep this file focused on providers and page routes.
// The routes below declare both the page and its access: App and bootstrap.tsx use the same table.
// Keep the exported table; the entry imports it. Add a public page once, with
// access: 'public'; there is no second path allowlist to update.
// AppRoot's `awaitSession` waits only while auth status is 'loading'. A stored
// token AND cached user restore synchronously without a request; token-only and
// cookie-only sessions need an asynchronous current-user request. Public pages
// then read the restored user when restoration succeeds. An 'unavailable' session
// still renders and may have a null user; handle that status separately from sign-out.
// A visitor with no session to restore makes no request. Keep it.
{{/feature}}
{{^feature auth}}
// bootstrap.tsx mounts the browser router outside AppRoot and AppLayout inside
// AppRoot's providers. Keep this file focused on providers and page routes.
// Keep the exported routes table; bootstrap.tsx passes it to AppLayout.
{{/feature}}
/**
 * Bonded providers for the application. The entry point supplies the router and shell.
 * @param props - The application shell and pages.
 * @returns The children with the application's bonded providers.
 */
export function AppRoot({ children }: { children: ReactNode }): ReactNode {
  return (
    <MoleculeProvider
{{#feature auth}}
      auth={authClient}
      awaitSession
{{/feature}}
      http={getHttpClient()}
      theme={themeProvider}
      storage={getStorageProvider()}
      i18n={i18nProvider}
    >
      {children}
    </MoleculeProvider>
  )
}

/**
 * Pages render inside the shared app shell, independently of access policy.
 * A page that deliberately owns its entire layout opts out with `layout: 'none'`.
 * The opt-out includes that route's descendants; it never changes their access.
 *
 * For URL filters loaded from the API, use one route declaration for each
 * choice's link and the list it loads. Mount the same view at /inventory
 * and /inventory/:category so the links stay visible while results load.
 *
 * @example
 * ```tsx
 * import type { ReactNode } from 'react'
 * import { ListRouteNav } from '@molecule/app-routing-react-router'
 *
 * export function InventoryFilters({
 *   categories,
 *   navigationLabel,
 *   renderResults,
 * }: {
 *   categories: readonly string[]
 *   navigationLabel: string
 *   renderResults: (category: string | undefined, page: number) => ReactNode
 * }) {
 *   const selections = Object.fromEntries(
 *     categories.map((category) => [
 *       category,
 *       { label: category, path: '/inventory/:category', params: { category } },
 *     ]),
 *   )
 *   return (
 *     <ListRouteNav aria-label={navigationLabel} selections={selections} list={{}}>
 *       {({ params, page }) => renderResults(params.category, page)}
 *     </ListRouteNav>
 *   )
 * }
 * ```
 */
export const routes: AppRoute[] = [
{{#feature auth}}
  { path: '/login', access: 'public', element: <Login /> },
  { path: '/signup', access: 'public', element: <Signup /> },
{{#feature footer}}
  { path: '/about', access: 'public', element: <About /> },
{{/feature}}
{{#feature emails}}
  { path: '/forgot-password', access: 'public', element: <ForgotPassword /> },
  { path: '/reset-password', access: 'public', element: <ResetPassword /> },
{{/feature}}
  {
    access: 'private',
{{#feature settings}}
    children: [
      { path: '/', access: 'private', element: <Home /> },
      { path: '/settings', access: 'private', element: <Settings /> },
{{#feature payments}}
      { path: '/plan-updated', access: 'private', element: <PlanUpdated /> },
{{/feature}}
    ],
{{/feature}}
{{^feature settings}}
{{#feature payments}}
    children: [
      { path: '/', access: 'private', element: <Home /> },
      { path: '/plan-updated', access: 'private', element: <PlanUpdated /> },
    ],
{{/feature}}
{{^feature payments}}
    children: [{ path: '/', access: 'private', element: <Home /> }],
{{/feature}}
{{/feature}}
  },
  { path: '*', access: 'public', element: <NotFound /> },
{{/feature}}
{{^feature auth}}
  { path: '/', element: <Home /> },
{{#feature footer}}
  { path: '/about', element: <About /> },
{{/feature}}
  { path: '*', element: <NotFound /> },
{{/feature}}
]

function NotFound(): ReactNode {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
        {t('notFound.title')}
      </h1>
      <Link to="/" className={cm.link}>
        {t('common.goBack')}
      </Link>
    </section>
  )
}

export function App() {
  return useRoutes(routes)
}
