/**
 * ExternalAuthSupabase bond setup
 *
 * The same file `npx mlcl add @molecule/api-external-auth-supabase --inject` generates
 * (path `api/src/bonds/external-auth-supabase.ts`), shown so a custom stack can copy it.
 *
 * Wires the Supabase provider through the core's setProvider() accessor. Until this runs,
 * verifyUserToken() THROWS "No external-auth provider bonded" on every protected request:
 * that is a wiring bug, never a bad token.
 *
 * Verification needs NO secret: the provider calls Supabase Auth with the PUBLIC anon key
 * (`SUPABASE_URL` + `SUPABASE_ANON_KEY`, or the app's existing `VITE_SUPABASE_URL` +
 * `VITE_SUPABASE_ANON_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY`), read lazily on the first
 * request.
 */

import { setProvider } from '@molecule/api-external-auth'
import { provider } from '@molecule/api-external-auth-supabase'

export function setupExternalAuthSupabase(): void {
  setProvider(provider)
}
