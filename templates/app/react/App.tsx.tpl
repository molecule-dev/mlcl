import type { ReactNode } from 'react'
import { Link, useRoutes } from 'react-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { MoleculeProvider, useTranslation } from '@molecule/app-react'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { getClassMap } from '@molecule/app-ui'

{{#feature auth}}
import { authClient, i18nProvider, themeProvider } from './bonds/index.js'
import type { AppRoute, RouteView } from './components/AuthGuard.js'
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
{{/feature}}
{{#feature auth}}
import { Login } from './pages/Login.js'
{{/feature}}
{{#feature payments}}
import { PlanUpdated } from './pages/PlanUpdated.js'
{{/feature}}
{{#feature emails}}
import { ResetPassword } from './pages/ResetPassword.js'
{{/feature}}
{{#feature settings}}
import { Settings } from './pages/Settings.js'
{{/feature}}
{{#feature auth}}
import { Signup } from './pages/Signup.js'
import { appPrivateViews as configuredPrivateViews, appRoutes } from './routes.js'
{{/feature}}
{{^feature auth}}
import { appRoutes } from './routes.js'
{{/feature}}

// Static page imports are a measured decision: lazy() triggers React's 300ms SUSPENSE_FALLBACK_THROTTLE
// and slows loads on this small page set. Keep routes static. bootstrap.tsx mounts the router outside
// AppRoot and the shell inside it; export `routes` so App and bootstrap.tsx share one table.
/** Bonded providers for the app; bootstrap.tsx supplies the router and shell. */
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

{{#feature auth}}
/** Private query-selected views composed from `routes.tsx` for `RouteAccess`. */
export const appPrivateViews: readonly RouteView[] = configuredPrivateViews

{{/feature}}
/**
 * Routes render inside the shared shell (`layout: 'none'` opts a route and its descendants out).
 * Application routes live in `routes.tsx`; framework auth/account routes and `*` fallback live here.
 * @example
 * ```tsx
 * import type { ReactNode } from 'react'
 * import { ListRouteNav } from '@molecule/app-routing-react-router'
 * export function InventoryFilters({ categories, navigationLabel, renderResults }: {
 *   categories: readonly string[]; navigationLabel: string
 *   renderResults: (category: string | undefined, page: number) => ReactNode
 * }) {
 *   const selections = Object.fromEntries(categories.map((c) => [c, { label: c, path: '/inventory/:category', params: { category: c } }]))
 *   return <ListRouteNav aria-label={navigationLabel} selections={selections} list={{}}>{({ params, page }) => renderResults(params.category, page)}</ListRouteNav>
 * }
 * ```
 */
{{#feature auth}}
export const routes: AppRoute[] = [
  ...appRoutes,
  { path: '/login', access: 'public', element: <Login /> },
  { path: '/signup', access: 'public', element: <Signup /> },
{{#feature footer}}
  { path: '/about', access: 'public', element: <About /> },
{{/feature}}
{{#feature emails}}
  { path: '/forgot-password', access: 'public', element: <ForgotPassword /> },
  { path: '/reset-password', access: 'public', element: <ResetPassword /> },
{{/feature}}
{{#feature settings}}
  {
    access: 'private',
    children: [
      { path: '/settings', access: 'private', element: <Settings /> },
{{#feature payments}}
      { path: '/plan-updated', access: 'private', element: <PlanUpdated /> },
{{/feature}}
    ],
  },
{{/feature}}
{{^feature settings}}
{{#feature payments}}
  {
    access: 'private',
    children: [{ path: '/plan-updated', access: 'private', element: <PlanUpdated /> }],
  },
{{/feature}}
{{/feature}}
  { path: '*', access: 'public', element: <NotFound /> },
]
{{/feature}}
{{^feature auth}}
{{#feature footer}}
export const routes: AppRoute[] = [
  ...appRoutes,
  { path: '/about', element: <About /> },
  { path: '*', element: <NotFound /> },
]
{{/feature}}
{{^feature footer}}
export const routes: AppRoute[] = [...appRoutes, { path: '*', element: <NotFound /> }]
{{/feature}}
{{/feature}}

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
