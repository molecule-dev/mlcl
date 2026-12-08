import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
        cm.sp('p', 8),
        cm.minH('[100dvh]'),
        cm.bgColor('background'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
          cm.sp('p', 10),
          cm.maxW('lg'),
          cm.textAlign('center'),
          cm.cornerRadius('3xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(16),
            cm.w(16),
            cm.cornerRadius('2xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.textSize('2xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
          )}
        >
          <span className="material-symbols-outlined" data-icon="explore_off">
            explore_off
          </span>
        </span>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '404 · Off the floor map' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'That bin does not exist.' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                "We couldn't find the page you were headed to. It may have been archived, the SKU could have moved, or the URL is just plain wrong.",
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
          )}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.h(11),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-dark'),
              cm.textColor('white'),
              cm.shadow(),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'hover' }).opacity(95),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
              data-icon="space_dashboard"
            >
              space_dashboard
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/inventory"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.h(11),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('background-secondary'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="search">
              search
            </span>
            {t('notFound.search', {}, { defaultValue: 'Search inventory' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
