import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_GRADIENT } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.bgColor('background'),
        cm.textAlign('center'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(16),
          cm.h(16),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.cornerRadius('full'),
          cm.textColor('white'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 30),
        )}
        style={{ background: BRAND_GRADIENT }}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          style={{ fontSize: 36 }}
          aria-hidden="true"
        >
          find_in_page
        </span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mt', 6),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.fontWeight('bold'),
        )}
        style={{ fontSize: 10 }}
      >
        {t('notFound.eyebrow', { app: APP_NAME }, { defaultValue: '{{app}} · 404' })}
      </p>
      <h1
        className={cm.cn(
          cm.textSize('4xl'),
          cm.sp('mt', 2),
          cm.sp('mb', 3),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('notFound.title', {}, { defaultValue: 'That page is not on file' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('base'),
          cm.sp('mb', 8),
          cm.textColor('on-surface-variant'),
          cm.maxW('md'),
        )}
      >
        {t(
          'notFound.body',
          {},
          {
            defaultValue:
              'The document or route you tried to open is no longer here. Head back to the dashboard or pick a section from the sidebar.',
          },
        )}
      </p>
      <div className={cm.flex({ gap: 'md' })}>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
          style={{ background: BRAND_GRADIENT }}
        >
          {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('notFound.home', {}, { defaultValue: 'Open landing page' })}
        </Link>
      </div>
    </div>
  )
}
