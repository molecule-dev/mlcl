import { PlanUpdated as PlanUpdatedView } from '@molecule/app-plan-updated-page-react'

import { AstroPageShell } from './Providers.js'

/**
 * The page a checkout returns to: it confirms the purchase with the API before thanking the
 * user. This app has no billing page, so the receipt link is left out.
 */
export function PlanUpdatedPage() {
  return <PlanUpdatedView receiptHref={null} />
}

export function PlanUpdatedIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <PlanUpdatedPage />
    </AstroPageShell>
  )
}
