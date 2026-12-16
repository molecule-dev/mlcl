{{#feature auth}}
import { authClient, setupProviders } from './bonds/index.js'

let providersInitialized = false
let authInitialized = false

/**
 * Wire bonded Molecule providers once per process (SSR and browser).
 * Must never call `authClient.initialize()` during SSR so auth state cannot leak across requests.
 */
export function ensureProviders(): void {
  if (providersInitialized) return
  providersInitialized = true
  setupProviders()
}

/**
 * Restore the stored browser session once on the client.
 * A rejected restore publishes `'unavailable'` through the auth store rather than throwing.
 */
export function initializeAuth(): void {
  if (typeof window === 'undefined' || authInitialized) return
  authInitialized = true
  authClient.initialize().catch((_error) => {
    // Intentionally ignored: the failure is already published as auth status.
  })
}
{{/feature}}
{{^feature auth}}
import { setupProviders } from './bonds/index.js'

let providersInitialized = false

/**
 * Wire bonded Molecule providers once per process (SSR and browser).
 */
export function ensureProviders(): void {
  if (providersInitialized) return
  providersInitialized = true
  setupProviders()
}
{{/feature}}
