/**
 * KycStripeIdentity bond setup
 *
 * The same file `npx mlcl add @molecule/api-kyc-stripe-identity --inject` generates
 * (path `api/src/bonds/kyc-stripe-identity.ts`), shown so a custom stack can copy it.
 *
 * Wires Stripe Identity through the core's setProvider() accessor, never a raw
 * bond('kyc', provider). The provider reads STRIPE_SECRET_KEY and
 * STRIPE_IDENTITY_WEBHOOK_SECRET lazily, on the first call, so the API boots before the
 * secrets are filled in. The first verification then fails with a "not configured" error
 * that names the missing variable.
 */

import { setProvider } from '@molecule/api-kyc'
import { provider } from '@molecule/api-kyc-stripe-identity'

export function setupKycStripeIdentity(): void {
  setProvider(provider)
}
