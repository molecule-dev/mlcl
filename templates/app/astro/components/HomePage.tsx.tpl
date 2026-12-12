import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AstroPageShell } from './Providers.js'

export function HomePage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()

  return (
    <div className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('home.greeting')}
        {user?.name || user?.email || t('home.world')}!
      </h1>
    </div>
  )
}

export function HomeIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <HomePage />
    </AstroPageShell>
  )
}
