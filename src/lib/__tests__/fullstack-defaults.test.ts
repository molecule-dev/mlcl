// @vitest-environment jsdom
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import * as reactNs from 'react'
import { act, createElement, type ReactNode } from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import { createRoot } from 'react-dom/client'
import * as reactRouter from 'react-router'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import { createJWTAuthClient } from '@molecule/app-auth'
import * as appReact from '@molecule/app-react'
import { AuthProvider } from '@molecule/app-react'
import { MemoryRouter } from '@molecule/app-routing-react-router'
import * as appUi from '@molecule/app-ui'
import { setClassMap } from '@molecule/app-ui'
import * as appUiReact from '@molecule/app-ui-react'
import { classMap } from '@molecule/app-ui-tailwind'

import { runStaticQualityChecks } from '../check-quality.js'
import { copyTemplateFiles, generateEnvFile } from '../scaffold.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

function evalConfigResolve(configSrc: string): {
  resolveApiBaseUrl: (rawUrl?: string, defaultPrefix?: string) => string
} {
  const { outputText } = ts.transpileModule(configSrc, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const mod: { exports: Record<string, unknown> } = { exports: {} }
  const req = (spec: string): unknown => {
    if (spec === '@molecule/app-i18n') {
      return { getProvider: () => ({ getLocale: () => 'en' }), registerContent: () => undefined }
    }
    if (spec === './locales/project.js') {
      return { loadLocaleContent: async () => ({}) }
    }
    throw new Error(`Unexpected import in config.ts: ${spec}`)
  }
  const patched = outputText.replace(/import\.meta\.env/g, '({})')
  new Function('require', 'exports', 'module', patched)(req, mod.exports, mod)
  return mod.exports as { resolveApiBaseUrl: (rawUrl?: string, defaultPrefix?: string) => string }
}

function evalTsxModule<T>(source: string, localModules: Record<string, unknown> = {}): T {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  })
  const mod: { exports: Record<string, unknown> } = { exports: {} }
  const req = (spec: string): unknown => {
    if (Object.prototype.hasOwnProperty.call(localModules, spec)) return localModules[spec]
    if (spec === 'react') return reactNs
    if (spec === 'react/jsx-runtime') return jsxRuntime
    if (spec === 'react-router') return reactRouter
    if (spec === '@molecule/app-react') return appReact
    if (spec === '@molecule/app-ui') return appUi
    if (spec === '@molecule/app-ui-react') return appUiReact
    throw new Error(`Unexpected import in generated TSX: ${spec}`)
  }
  new Function('require', 'exports', 'module', outputText)(req, mod.exports, mod)
  return mod.exports as T
}

describe('Wave 28 L5: full-stack API base/proxy contract and explicit auth/logout/theme defaults', () => {
  it('normalizes unset, origin-only local, explicit-prefix, local-path, and external VITE_API_URL in generated config.ts', async () => {
    const dir = makeTempDir('mlcl-l5-config-')
    await copyTemplateFiles(dir, 'react', 'demo-app', {}, new Set(['auth']))
    const configSrc = readFileSync(join(dir, 'src', 'config.ts'), 'utf8')

    expect(configSrc).toContain('export function resolveApiBaseUrl')
    expect(configSrc).toContain(
      "export const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL || '/api')",
    )

    const { resolveApiBaseUrl } = evalConfigResolve(configSrc)

    // Unset / empty defaults to same-origin /api.
    expect(resolveApiBaseUrl(undefined)).toBe('/api')
    expect(resolveApiBaseUrl('')).toBe('/api')
    expect(resolveApiBaseUrl('   ')).toBe('/api')

    // Origin-only local loopback URLs normalize to same-origin /api so Vite proxies them
    // and preserves cookies + Host headers for CSRF checks on custom ports.
    expect(resolveApiBaseUrl('http://localhost:4010')).toBe('/api')
    expect(resolveApiBaseUrl('http://localhost:4010/')).toBe('/api')
    expect(resolveApiBaseUrl('http://127.0.0.1:4010')).toBe('/api')
    expect(resolveApiBaseUrl('http://127.0.0.1:4010/')).toBe('/api')
    expect(resolveApiBaseUrl('http://[::1]:4010')).toBe('/api')
    expect(resolveApiBaseUrl('https://localhost:4443/')).toBe('/api')

    // Explicit relative prefixes keep leading slash and drop trailing slash.
    expect(resolveApiBaseUrl('/api')).toBe('/api')
    expect(resolveApiBaseUrl('/api/')).toBe('/api')
    expect(resolveApiBaseUrl('/v1/')).toBe('/v1')
    expect(resolveApiBaseUrl('v1')).toBe('/v1')

    // Explicit path on local origin preserves full origin + path (without trailing slash).
    expect(resolveApiBaseUrl('http://localhost:4010/api')).toBe('http://localhost:4010/api')
    expect(resolveApiBaseUrl('http://localhost:4010/api/')).toBe('http://localhost:4010/api')
    expect(resolveApiBaseUrl('http://127.0.0.1:4010/v1/')).toBe('http://127.0.0.1:4010/v1')

    // External origins (origin-only or with explicit path) stay absolute without trailing slash.
    expect(resolveApiBaseUrl('https://api.example.com')).toBe('https://api.example.com')
    expect(resolveApiBaseUrl('https://api.example.com/')).toBe('https://api.example.com')
    expect(resolveApiBaseUrl('https://api.example.com/v2/')).toBe('https://api.example.com/v2')

    // .env.example documents both VITE_API_URL and optional VITE_API_PROXY_TARGET cleanly.
    await generateEnvFile(dir, [], 'app', 'demo-app')
    const envExample = readFileSync(join(dir, '.env.example'), 'utf8')
    expect(envExample).toContain('VITE_API_URL=')
    expect(envExample).toContain('VITE_API_PROXY_TARGET=')
    expect(envExample).not.toContain('\u2014')
  })

  it('enforces explicit public vs protected logout destinations, auth-page omission, and restored sessions with generated AuthGuard + UserMenu', async () => {
    setClassMap(classMap)
    const dir = makeTempDir('mlcl-l5-auth-ui-')
    await copyTemplateFiles(dir, 'react', 'auth-demo', {}, new Set(['auth']))

    const authGuardPath = join(dir, 'src', 'components', 'AuthGuard.tsx')
    const userMenuPath = join(dir, 'src', 'components', 'UserMenu.tsx')
    const navigationPath = join(dir, 'src', 'navigation.ts')
    const navTestPath = join(dir, 'src', '__tests__', 'navigation.test.tsx')

    const authGuardSrc = readFileSync(authGuardPath, 'utf8')
    const userMenuSrc = readFileSync(userMenuPath, 'utf8')
    const navigationSrc = readFileSync(navigationPath, 'utf8')
    const navTestSrc = readFileSync(navTestPath, 'utf8')
    expect(authGuardSrc).toContain('export const LOGIN_PATH')
    expect(authGuardSrc).toContain('export function isPrivateRouteLocation')
    expect(authGuardSrc).toContain('export function logoutDestinationForLocation')
    expect(userMenuSrc).toContain('export const AUTH_PATHS')
    expect(userMenuSrc).toContain('export function isAuthPath')
    expect(navTestSrc).toContain('stays guest on public-route logout')
    expect(navTestSrc).not.toContain('\u2014')

    const authGuardMod = evalTsxModule<{
      LOGIN_PATH: string
      RouteAccess: (props: { children: ReactNode; routes: unknown[] }) => ReactNode
      isPrivateRouteLocation: (
        routes: Array<{ path?: string; access: 'public' | 'private'; children?: unknown[] }>,
        location: { pathname: string; search: string },
      ) => boolean
      logoutDestinationForLocation: (
        routes: Array<{ path?: string; access: 'public' | 'private'; children?: unknown[] }>,
        location: { pathname: string; search: string },
      ) => string | null
    }>(authGuardSrc)
    const navigationMod = evalTsxModule<Record<string, unknown>>(navigationSrc)
    const userMenuMod = evalTsxModule<{
      AUTH_PATHS: ReadonlySet<string>
      isAuthPath: (pathname: string) => boolean
      UserMenu: () => ReactNode
    }>(userMenuSrc, { '../navigation.js': navigationMod })

    const { Route, Routes, useLocation } = await import('react-router')
    const testRoutes = [
      { path: '/login', access: 'public' as const },
      { path: '/signup', access: 'public' as const },
      { path: '/about', access: 'public' as const },
      {
        access: 'private' as const,
        children: [{ path: '/dashboard', access: 'private' as const }],
      },
    ]

    // Explicit logout destination contract: public -> stay guest (null), protected -> /login.
    expect(authGuardMod.LOGIN_PATH).toBe('/login')
    expect(
      authGuardMod.logoutDestinationForLocation(testRoutes, { pathname: '/about', search: '' }),
    ).toBeNull()
    expect(
      authGuardMod.logoutDestinationForLocation(testRoutes, { pathname: '/dashboard', search: '' }),
    ).toBe('/login')
    expect(userMenuMod.isAuthPath('/login')).toBe(true)
    expect(userMenuMod.isAuthPath('/signup/')).toBe(true)
    expect(userMenuMod.isAuthPath('/about')).toBe(false)

    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

    const mountHarness = async (
      initialPath: string,
      client: ReturnType<typeof createJWTAuthClient>,
    ): Promise<{
      container: HTMLDivElement
      unmount: () => Promise<void>
    }> => {
      function LocationProbe(): ReactNode {
        const loc = useLocation()
        return createElement('output', { 'data-mol-id': 'loc' }, loc.pathname)
      }
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      const { RouteAccess } = authGuardMod
      const { UserMenu } = userMenuMod
      await act(async () => {
        root.render(
          createElement(
            MemoryRouter,
            { initialEntries: [initialPath] },
            createElement(LocationProbe),
            createElement(
              AuthProvider,
              { client },
              createElement('header', null, createElement(UserMenu)),
              createElement(
                RouteAccess,
                { routes: testRoutes },
                createElement(
                  Routes,
                  null,
                  createElement(Route, {
                    path: '/login',
                    element: createElement('h1', null, 'Login Form'),
                  }),
                  createElement(Route, {
                    path: '/about',
                    element: createElement('h1', null, 'Public About'),
                  }),
                  createElement(Route, {
                    path: '/dashboard',
                    element: createElement('h1', null, 'Private Dashboard'),
                  }),
                ),
              ),
            ),
          ),
        )
      })
      return {
        container,
        unmount: async () => {
          await act(async () => {
            root.unmount()
          })
          container.remove()
        },
      }
    }

    // 1. Public-route logout stays on /about as guest and restores header Log in / Sign up links.
    const publicClient = createJWTAuthClient({
      storage: 'memory',
      autoRefresh: false,
      logoutEndpoint: null,
    })
    await publicClient.initialize()
    publicClient.setSession({
      user: { id: 'u-1', email: 'pub@example.test', name: 'Public Reader' },
      accessToken: 'tok-pub',
    })
    const pubMount = await mountHarness('/about', publicClient)
    try {
      expect(pubMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe('/about')
      const logoutBtn = pubMount.container.querySelector<HTMLButtonElement>(
        'button[data-mol-id="log-out"]',
      )
      expect(logoutBtn).not.toBeNull()
      await act(async () => {
        logoutBtn!.click()
      })
      expect(pubMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe('/about')
      expect(pubMount.container.querySelector('h1')?.textContent).toBe('Public About')
      expect(pubMount.container.querySelectorAll('header a[href="/login"]')).toHaveLength(1)
      expect(pubMount.container.querySelectorAll('header a[href="/signup"]')).toHaveLength(1)
    } finally {
      await pubMount.unmount()
      publicClient.destroy()
    }

    // 2. Protected-route logout redirects to /login and omits redundant header auth links.
    const privateClient = createJWTAuthClient({
      storage: 'memory',
      autoRefresh: false,
      logoutEndpoint: null,
    })
    await privateClient.initialize()
    privateClient.setSession({
      user: { id: 'u-2', email: 'priv@example.test', name: 'Private Owner' },
      accessToken: 'tok-priv',
    })
    const privMount = await mountHarness('/dashboard', privateClient)
    try {
      expect(privMount.container.querySelector('h1')?.textContent).toBe('Private Dashboard')
      const logoutBtn = privMount.container.querySelector<HTMLButtonElement>(
        'button[data-mol-id="log-out"]',
      )
      expect(logoutBtn).not.toBeNull()
      await act(async () => {
        logoutBtn!.click()
      })
      expect(privMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe('/login')
      expect(privMount.container.querySelector('h1')?.textContent).toBe('Login Form')
      expect(privMount.container.querySelectorAll('header a[href="/login"]')).toHaveLength(0)
      expect(privMount.container.querySelectorAll('header a[href="/signup"]')).toHaveLength(0)
    } finally {
      await privMount.unmount()
      privateClient.destroy()
    }

    // 3. Restored session stays authenticated on protected route (no premature /login redirect).
    const prevFetch = globalThis.fetch
    let resolveRestore!: (value: Response) => void
    globalThis.fetch = (async () =>
      new Promise<Response>((resolve) => {
        resolveRestore = resolve
      })) as typeof globalThis.fetch
    const restoreClient = createJWTAuthClient({
      baseURL: '/api',
      storage: 'memory',
      cookieRestore: 'always',
      currentUserEndpoint: '/users/me',
      autoRefresh: false,
      logoutEndpoint: null,
    })
    const initPromise = restoreClient.initialize()
    const restoreMount = await mountHarness('/dashboard', restoreClient)
    try {
      // While restoring (status === 'loading'), protected route holds and does NOT redirect to /login.
      expect(restoreMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe(
        '/dashboard',
      )
      expect(restoreMount.container.querySelector('h1')?.textContent).not.toBe('Login Form')
      await act(async () => {
        resolveRestore(
          new Response(
            JSON.stringify({ user: { id: 'u-restored', email: 'restored@example.test' } }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
        await initPromise
      })
      expect(restoreMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe(
        '/dashboard',
      )
      expect(restoreMount.container.querySelector('h1')?.textContent).toBe('Private Dashboard')
    } finally {
      globalThis.fetch = prevFetch
      await restoreMount.unmount()
      restoreClient.destroy()
    }

    // 4. Unavailable session (500 during restore) preserves privacy: shows error banner, never renders Private Dashboard or redirects to /login.
    const prevFetchUnavail = globalThis.fetch
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Upstream unavailable' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })) as typeof globalThis.fetch
    const unavailClient = createJWTAuthClient({
      baseURL: '/api',
      storage: 'memory',
      cookieRestore: 'always',
      currentUserEndpoint: '/users/me',
      autoRefresh: false,
      logoutEndpoint: null,
    })
    await unavailClient.initialize().catch(() => {})
    const unavailMount = await mountHarness('/dashboard', unavailClient)
    try {
      expect(unavailMount.container.querySelector('[data-mol-id="loc"]')?.textContent).toBe(
        '/dashboard',
      )
      expect(unavailMount.container.querySelector('h1')?.textContent).not.toBe('Private Dashboard')
      expect(unavailMount.container.querySelector('h1')?.textContent).not.toBe('Login Form')
      expect(unavailMount.container.querySelector('[role="status"]')).not.toBeNull()
      expect(
        unavailMount.container.querySelector('[data-mol-id="load-error-retry"]'),
      ).not.toBeNull()
    } finally {
      globalThis.fetch = prevFetchUnavail
      await unavailMount.unmount()
      unavailClient.destroy()
    }
  })

  it('preserves single-theme (themeToggle={null} without dark CSS) vs dual-theme invariants in static quality checks', () => {
    const makeApp = (headerSrc: string, themeCss: string): string => {
      const root = makeTempDir('mlcl-l5-theme-')
      mkdirSync(join(root, 'app', 'src', 'components'), { recursive: true })
      writeFileSync(
        join(root, 'package.json'),
        JSON.stringify({ name: 'theme-demo', workspaces: ['app'] }),
      )
      writeFileSync(
        join(root, 'app', 'package.json'),
        JSON.stringify({
          name: 'theme-demo-app',
          dependencies: {
            '@molecule/app-react': '1.0.0',
            '@molecule/app-header-react': '1.0.0',
            '@molecule/app-ui': '1.0.0',
          },
        }),
      )
      writeFileSync(
        join(root, 'app', 'src', 'App.tsx'),
        "export const routes = [{ path: '/' }, { path: '/about' }, { path: '/login' }]\n",
      )
      writeFileSync(join(root, 'app', 'src', 'components', 'Header.tsx'), headerSrc)
      writeFileSync(join(root, 'app', 'src', 'theme.css'), themeCss)
      return root
    }

    // 1. Single-theme app (themeToggle={null} with no dark-mode CSS selector) passes cleanly.
    const singleThemeRoot = makeApp(
      'import { AppHeader } from \'@molecule/app-header-react\'\nexport const Header = () => <AppHeader appName="Demo" themeToggle={null} />\n',
      ':root { --color-background: #faf9f6; --color-foreground: #1c1917; }\n',
    )
    const singleRes = runStaticQualityChecks(singleThemeRoot, join(singleThemeRoot, 'app'))
    expect(singleRes.errors.filter((e) => e.includes('themeToggle'))).toEqual([])

    // 2. Dual-theme app (default toggle with dark-mode CSS selector) passes cleanly.
    const dualThemeRoot = makeApp(
      'import { AppHeader } from \'@molecule/app-header-react\'\nexport const Header = () => <AppHeader appName="Demo" />\n',
      ':root { --color-background: #ffffff; }\n[data-mol-mode="dark"] { --color-background: #0f172a; }\n',
    )
    const dualRes = runStaticQualityChecks(dualThemeRoot, join(dualThemeRoot, 'app'))
    expect(dualRes.errors.filter((e) => e.includes('themeToggle'))).toEqual([])

    // 3. Contradictory app (themeToggle={null} while defining dark-mode CSS) is caught cleanly.
    const brokenThemeRoot = makeApp(
      'import { AppHeader } from \'@molecule/app-header-react\'\nexport const Header = () => <AppHeader appName="Demo" themeToggle={null} />\n',
      ':root { --color-background: #ffffff; }\n[data-mol-mode="dark"] { --color-background: #0f172a; }\n',
    )
    const brokenRes = runStaticQualityChecks(brokenThemeRoot, join(brokenThemeRoot, 'app'))
    expect(brokenRes.errors.some((e) => e.includes('themeToggle={null}'))).toBe(true)
  })
})
