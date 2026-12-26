import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageMeta } from './PageMeta.js'

/**
 * Shared 404 view rendered both for unknown routes and when a post, tag, or
 * archive page does not exist.
 */
export function NotFoundView() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(cm.container({ size: 'md' }), cm.textCenter, cm.sp('py', 12))}
      data-mol-id="not-found-page"
    >
      <PageMeta
        title={t('notFound.title', undefined, { defaultValue: 'Page not found' })}
        description=""
      />
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('notFound.title', undefined, { defaultValue: 'Page not found' })}
      </h1>
      <p className={cm.sp('pt', 6)}>
        <Link className={cm.link} to="/" data-mol-id="not-found-home">
          {t('notFound.home', undefined, { defaultValue: 'Back to the front page' })}
        </Link>
      </p>
    </div>
  )
}
