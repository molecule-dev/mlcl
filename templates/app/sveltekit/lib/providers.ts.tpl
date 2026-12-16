{{#feature auth}}
import { authClient, setupProviders } from '#lib/bonds/index.js'

import { type AuthClient, createJWTAuthClient, type UserProfile } from '@molecule/app-auth'

let providersReady = false
let authStarted = false

/** Bond every Molecule provider once (safe during both SSR and client hydration). */
export function ensureProviders(): void {
  if (providersReady) return
  providersReady = true
  setupProviders()
}

/**
 * Create an isolated, inert AuthClient for a single SSR render pass so no user
 * session state can ever leak through the shared client singleton across requests.
 */
export function createSsrAuthClient(): AuthClient<UserProfile> {
  return createJWTAuthClient<UserProfile>({ autoRefresh: false })
}

/** Start client-side session restoration once after hydration. */
export function initializeAuth(): void {
  if (typeof window === 'undefined' || authStarted) return
  authStarted = true
  // AuthGuard reads the session status, including 'unavailable' on a network or server error.
  authClient.initialize().catch((_error) => {
    // The client already publishes the failure through the auth store.
  })
}
{{/feature}}
{{^feature auth}}
import { setupProviders } from '#lib/bonds/index.js'

let providersReady = false

/** Bond every Molecule provider once (safe during both SSR and client hydration). */
export function ensureProviders(): void {
  if (providersReady) return
  providersReady = true
  setupProviders()
}
{{/feature}}
