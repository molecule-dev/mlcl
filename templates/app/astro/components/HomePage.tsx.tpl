{{#feature auth}}
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
{{/feature}}
{{^feature auth}}
import { useTranslation } from '@molecule/app-react'
{{/feature}}
import { getClassMap } from '@molecule/app-ui'

import { AstroPageShell } from './Providers.js'

export function HomePage() {
  const cm = getClassMap()
  const { t } = useTranslation()
{{#feature auth}}
  const { user } = useAuth<UserProfile>()
{{/feature}}

  return (
    <div className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('home.greeting')}
{{#feature auth}}
        {user?.name || user?.email || t('home.world')}!
{{/feature}}
{{^feature auth}}
        {t('home.world')}!
{{/feature}}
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
