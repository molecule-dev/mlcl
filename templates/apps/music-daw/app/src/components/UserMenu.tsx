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

export function UserMenu({ side }: { side?: 'left' | 'right' }) {
  const cm = getClassMap()
  return (
    // Trigger ships 26px tall from the shared bundle — pad it to a 40px
    // touch target here (fleet-known gap; the className composes onto the
    // trigger button without changing its icon or layout).
    <MoleculeUserMenu className={cm.cn(cm.minH({ px: 40 }), cm.minW({ px: 40 }))} side={side}>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
