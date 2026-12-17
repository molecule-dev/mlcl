import { setProvider } from '@molecule/api-compliance'
import { createProvider } from '@molecule/api-compliance-gdpr'

import { dataCollectors, RETAINED_CATEGORIES } from '../lib/data-collectors.js'

/**
 * Wires the GDPR compliance provider WITH this app's data collectors. Call once
 * at startup.
 *
 * Use `createProvider({ dataCollectors })`, not the bare `provider` export that
 * `mlcl add --inject` generates: without collectors `exportUserData()` returns an
 * empty `data` object and `deleteUserData()` erases nothing (status `'failed'`).
 */
export function setupCompliance(): void {
  setProvider(
    createProvider({
      legalObligationCategories: RETAINED_CATEGORIES,
      dataCollectors,
    }),
  )
}
