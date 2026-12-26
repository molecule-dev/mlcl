import { Suspense } from 'react'
import { Route, Routes } from 'react-router'

import { MoleculeProvider } from '@molecule/app-react'
import { lazyPage } from '@molecule/app-routing-react-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

import { i18nProvider, themeProvider } from './bonds/index.js'
import { SiteLayout } from './components/SiteLayout.js'

const About = lazyPage(() => import('./pages/About.js').then((m) => ({ default: m.About })))
const Home = lazyPage(() => import('./pages/Home.js').then((m) => ({ default: m.Home })))
const NotFound = lazyPage(() =>
  import('./pages/NotFound.js').then((m) => ({ default: m.NotFound })),
)
const Post = lazyPage(() => import('./pages/Post.js').then((m) => ({ default: m.Post })))
const Tag = lazyPage(() => import('./pages/Tag.js').then((m) => ({ default: m.Tag })))
const Tags = lazyPage(() => import('./pages/Tags.js').then((m) => ({ default: m.Tags })))

/**
 * Preload the lazy page chunk matching `pathname` before `hydrateRoot()` so
 * SSR hydration mounts the resolved route synchronously without flashing
 * `<Suspense fallback={null}>`.
 *
 * @param pathname - Router-relative path (with `ROUTER_BASENAME` stripped).
 */
export function preloadRoute(pathname: string): Promise<void> {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/' || /^\/page\/[^/]+$/.test(clean)) return Home.preload()
  if (clean === '/tags') return Tags.preload()
  if (/^\/tags\/[^/]+$/.test(clean)) return Tag.preload()
  if (clean === '/about') return About.preload()
  if (/^\/[^/]+$/.test(clean)) return Post.preload()
  return NotFound.preload()
}

/**
 * The site's routes — the URL space src/content.ts describes. The router
 * around this component is the entry's job: `main.tsx` mounts it in a
 * `BrowserRouter` (dev + hydration) and `entry-server.tsx` renders it in a
 * `StaticRouter` at build time, both from `@molecule/app-routing-react-router`.
 * `/:slug` must stay last: it catches any one-segment path that is not a fixed
 * page.
 */
export function App() {
  return (
    <MoleculeProvider theme={themeProvider} storage={getStorageProvider()} i18n={i18nProvider}>
      <Suspense fallback={null}>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/page/:page" element={<Home />} />
            <Route path="/tags" element={<Tags />} />
            <Route path="/tags/:tag" element={<Tag />} />
            <Route path="/about" element={<About />} />
            <Route path="/:slug" element={<Post />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </MoleculeProvider>
  )
}
