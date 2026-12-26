import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'

/** Handle returned by {@link renderApp} for rerendering and cleanup. */
export interface MountedApp {
  container: HTMLDivElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

/**
 * Mount a React element into an attached jsdom container inside `act()`.
 * Reuse this helper across frontend tests instead of repeating `createRoot()`
 * boilerplate in every test file.
 */
export async function renderApp(element: ReactElement): Promise<MountedApp> {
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
