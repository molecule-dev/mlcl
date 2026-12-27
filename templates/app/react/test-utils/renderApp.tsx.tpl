import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'

/** Options for {@link renderApp}. */
export interface RenderAppOptions {
  /**
   * Initialize Molecule providers (`setupProviders()`) once before mounting so
   * components calling `getClassMap()`, i18n, or theme bonds work out of the box.
   * Defaults to `true`. Pass `false` to skip importing `../bonds/index.js`.
   */
  setupProviders?: boolean
}

/** Handle returned by {@link renderApp} for rerendering and cleanup. */
export interface MountedApp {
  container: HTMLDivElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

let providersPromise: Promise<void> | null = null

/**
 * Mount a React element into an attached jsdom container inside `act()`.
 * Lazily initializes Molecule providers once (pass `{ setupProviders: false }`
 * to opt out) so components using `getClassMap()` or bonded services render
 * cleanly without boilerplate or duplicate listener registration.
 */
export async function renderApp(
  element: ReactElement,
  options?: RenderAppOptions,
): Promise<MountedApp> {
  if (options?.setupProviders !== false) {
    if (!providersPromise) {
      providersPromise = (async () => {
        const bonds = await import('../bonds/index.js')
        if (typeof bonds.setupProviders === 'function') {
          await bonds.setupProviders()
        }
      })().catch((error: unknown) => {
        providersPromise = null
        throw error
      })
    }
    await providersPromise
  }
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return {
    container,
    async rerender(next: ReactElement): Promise<void> {
      await act(async () => {
        root.render(next)
      })
    },
    async unmount(): Promise<void> {
      await act(async () => {
        root.unmount()
      })
      container.remove()
    },
  }
}

/** Alias of {@link renderApp} kept for full-stack overlay tests. */
export const mountApp = renderApp
