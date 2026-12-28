import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'

import { hasClassMap } from '@molecule/app-ui'

/** Options for {@link renderApp}. */
export interface RenderAppOptions {
  /**
   * Initialize Molecule providers (`setupProviders()`) before mounting when the
   * UI ClassMap bond is not yet registered, so components calling `getClassMap()`,
   * i18n, or theme bonds work out of the box without duplicating setup calls.
   * Defaults to `true`. Pass `false` to skip importing `../bonds/index.js`.
   */
  setupProviders?: boolean
}

/** Options for {@link waitForCondition}. */
export interface WaitForConditionOptions {
  /** Maximum wait duration in milliseconds before failing. Defaults to `2000`. */
  timeoutMs?: number
  /** Polling interval in milliseconds after initial microtask flushes. Defaults to `10`. */
  intervalMs?: number
  /** Optional message included when the condition times out. */
  message?: string
}

/** Handle returned by {@link renderApp} for rerendering and cleanup. */
export interface MountedApp {
  container: HTMLDivElement
  rerender: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

let providersPromise: Promise<void> | null = null

function nextMacrotask(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, delayMs)
  })
}

function usesFakeTimers(): boolean {
  return typeof globalThis.setTimeout === 'function' && 'clock' in globalThis.setTimeout
}

/**
 * Wait for a DOM or state condition inside React `act()` without hardcoded sleep loops.
 *
 * Accepts either a predicate returning a truthy value (resolves to that value) or an
 * assertion callback that throws until the expected state is rendered. Flushes React
 * microtasks first so stubbed async fetches resolve immediately, then polls cleanly
 * until `timeoutMs` expires.
 */
export async function waitForCondition<T>(
  condition: () => T | Promise<T>,
  options?: WaitForConditionOptions,
): Promise<Exclude<T, false | null | undefined>> {
  const timeoutMs = options?.timeoutMs ?? 2_000
  const intervalMs = options?.intervalMs ?? 10
  const started = Date.now()
  const fakeTimers = usesFakeTimers()
  let lastError: unknown
  let microtaskPasses = 0

  for (;;) {
    try {
      let value!: T
      await act(async () => {
        await Promise.resolve()
        value = await condition()
      })
      if (value !== false && value !== null && value !== undefined) {
        return value as Exclude<T, false | null | undefined>
      }
      lastError = undefined
    } catch (error) {
      lastError = error
    }

    const elapsed = Date.now() - started
    if (elapsed >= timeoutMs || (fakeTimers && microtaskPasses >= 12)) {
      if (lastError !== undefined) throw lastError
      const detail = options?.message ? `: ${options.message}` : ''
      throw new Error(`Condition not met within ${timeoutMs}ms${detail}`)
    }

    if (microtaskPasses < 6 || fakeTimers) {
      microtaskPasses += 1
      await act(async () => {
        await Promise.resolve()
      })
    } else {
      await act(async () => {
        await nextMacrotask(intervalMs)
      })
    }
  }
}

/**
 * Mount a React element into an attached jsdom container inside `act()`.
 * Lazily initializes Molecule providers when `!hasClassMap()` (pass
 * `{ setupProviders: false }` to opt out) so components using `getClassMap()`
 * or bonded services render cleanly without boilerplate or duplicate setup.
 * Note: `@molecule/app-http` retries eligible 503 responses twice, so error-state
 * `fetch` stubs should keep returning 500/503 until the Retry button is clicked.
 */
export async function renderApp(
  element: ReactElement,
  options?: RenderAppOptions,
): Promise<MountedApp> {
  if (options?.setupProviders !== false && !hasClassMap()) {
    if (!providersPromise) {
      providersPromise = (async () => {
        const bonds = await import('../bonds/index.js')
        if (typeof bonds.setupProviders === 'function') {
          await bonds.setupProviders()
        }
      })().finally(() => {
        providersPromise = null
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
