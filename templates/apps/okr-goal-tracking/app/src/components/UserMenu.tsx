import { lazy, Suspense } from 'react'

import { getClassMap } from '@molecule/app-ui'
import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-react'

const SettingsPanel = lazy(() =>
  import('./SettingsPanel.js').then((m) => ({ default: m.SettingsPanel })),
)

function UserMenuPanel() {
  return (
    <Suspense fallback={null}>
      <SettingsPanel onClose={usePanelClose()} />
    </Suspense>
  )
}

export function UserMenu() {
  const cm = getClassMap()
  return (
    // 44px trigger — the shared ghost `sm` button is ~36px, under the 40px
    // mobile tap-target floor (fleet-qa 2026-09-22). className composes last
    // onto the trigger button, so this overrides the size classes.
    <MoleculeUserMenu className={cm.cn(cm.h(11), cm.w(11))}>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
