{{#feature auth}}
import { authClient, setupProviders } from './bonds/index.js'
{{/feature}}
{{^feature auth}}
import { setupProviders } from './bonds/index.js'
{{/feature}}

let providersReady = false
{{#feature auth}}
let authStarted = false
{{/feature}}

/** Bond every Molecule provider once (safe during both SSR and client hydration). */
export function ensureProviders(): void {
  if (providersReady) return
  providersReady = true
  setupProviders()
}

{{#feature auth}}
/** Start client-side session restoration once after hydration. */
export function initializeAuth(): void {
  if (typeof window === 'undefined' || authStarted) return
  authStarted = true
  // AuthGuard reads the session status, including 'unavailable' on a network or server error.
  authClient.initialize().catch((_error) => {
    // The client already publishes the failure through the auth store.
  })
}

/** Set up providers and start client session restoration. */
export function initializeApp(): void {
  ensureProviders()
  initializeAuth()
}
{{/feature}}
{{^feature auth}}
/** Set up providers before mounting the app. */
export function initializeApp(): void {
  ensureProviders()
}
{{/feature}}
