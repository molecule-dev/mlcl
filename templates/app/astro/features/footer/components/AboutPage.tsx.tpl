import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_DESCRIPTION, APP_NAME, WEBSITE_URL } from '../branding.js'
import { AstroPageShell } from './Providers.js'

/**
 * About page — reachable at `/about`, where the Footer's "About" link points.
 */
export function AboutPage() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
      </h1>
      <p className={cm.cn(cm.sp('pt', 4), cm.textMuted)}>
        {t(
          'about.description',
          { description: APP_DESCRIPTION },
          { defaultValue: '{{description}}' },
        )}
      </p>
      {WEBSITE_URL ? (
        <p className={cm.sp('pt', 6)}>
          <a className={cm.link} href={WEBSITE_URL} target="_blank" rel="noopener noreferrer">
            {t('about.visitWebsite', undefined, { defaultValue: 'Visit our website →' })}
          </a>
        </p>
      ) : null}
    </div>
  )
}

export function AboutIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <AboutPage />
    </AstroPageShell>
  )
}
