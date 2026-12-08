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
    <MoleculeUserMenu className={cm.cn(cm.minH({ px: 36 }), cm.minW({ px: 36 }))} side="left">
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
