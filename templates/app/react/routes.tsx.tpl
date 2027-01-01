{{#feature auth}}
import type { AppRoute, RouteView } from './components/AuthGuard.js'
import { Home } from './pages/Home.js'

// Keep page imports static (lazy() triggers React's 300ms SUSPENSE_FALLBACK_THROTTLE).
/** Application-owned routes composed into the shared router table by `App.tsx`. */
export const appRoutes: AppRoute[] = [{ path: '/', access: 'private', element: <Home /> }]

/** Query-selected private views that require sign-in on an otherwise public path. */
export const appPrivateViews: readonly RouteView[] = []
{{/feature}}
{{^feature auth}}
import type { AppRoute } from './components/AppLayout.js'
import { Home } from './pages/Home.js'

// Keep page imports static (lazy() triggers React's 300ms SUSPENSE_FALLBACK_THROTTLE).
/** Application-owned routes composed into the shared router table by `App.tsx`. */
export const appRoutes: AppRoute[] = [{ path: '/', element: <Home /> }]
{{/feature}}
