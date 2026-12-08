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
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-container'),
        cm.gradientVia('surface'),
        cm.gradientTo('surface'),
        cm.textAlign('center'),
      )}
    >
      <div
        className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'lg' }), cm.maxW('md'))}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary'),
            cm.textColor('on-primary'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            restaurant_menu
          </span>
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          404
        </p>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This table is not on the floor.' })}
        </h1>
        <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
          {t(
            'notFound.subheading',
            {},
            {
              defaultValue:
                'The page you were looking for has been seated elsewhere — or never existed.',
            },
          )}
        </p>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              dashboard
            </span>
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
            {t('notFound.toLanding', { app: APP_NAME }, { defaultValue: '{{app}} home' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
