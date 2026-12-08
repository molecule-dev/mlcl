import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      <div className={cm.cn(cm.maxW('lg'), cm.w('full'), cm.textAlign('center'), cm.sp('px', 6))}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.w(28),
            cm.h(28),
            cm.cornerRadius('3xl'),
            cm.sp('mb', 6),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            view_kanban
          </span>
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -2),
              cm.offset('right', -2),
              cm.sp('px', 3),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.shadow(),
            )}
          >
            404
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Card not found' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 3),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This card got moved off the board.' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'The page you tried to reach was archived or never existed. Drift back to your dashboard and pick up where you left off.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.sp('mt', 8),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(3),
          )}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
            )}
          >
            <span className="material-symbols-outlined">dashboard</span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/boards"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.boardsCta', {}, { defaultValue: 'Browse boards' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
