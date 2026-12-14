import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'

import { AstroPageShell } from './Providers.js'

export function NotFoundPage(): ReactNode {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
        {t('notFound.title')}
      </h1>
      <Link to="/" className={cm.link}>
        {t('common.goBack')}
      </Link>
    </section>
  )
}

export function NotFoundIsland({ initialPath }: { initialPath?: string }): ReactNode {
  return (
    <AstroPageShell initialPath={initialPath}>
      <NotFoundPage />
    </AstroPageShell>
  )
}
