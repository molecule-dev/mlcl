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
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.sp('px', 6),
        cm.sp('py', 12),
        cm.textAlign('center'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 48 }),
          cm.textColor('primary'),
          cm.bgColor('primary', 10),
          cm.sp('p', 5),
          cm.cornerRadius('full'),
          cm.sp('mb', 6),
        )}
      >
        explore_off
      </span>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
        )}
      >
        404
      </p>
      <h1
        className={cm.cn(
          cm.sp('mt', 2),
          cm.textSize('4xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.fontFamily('headline'),
          cm.textColor('on-surface'),
          cm.maxW('lg'),
        )}
      >
        {t('notFound.heading', {}, { defaultValue: 'We can’t find that page.' })}
      </h1>
      <p className={cm.cn(cm.sp('mt', 4), cm.textColor('on-surface-variant'), cm.maxW('md'))}>
        {t(
          'notFound.body',
          {},
          {
            defaultValue:
              'The link may have been moved, deleted, or simply mistyped. Try one of these instead:',
          },
        )}
      </p>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.gap(3),
          cm.sp('mt', 8),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('white'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).shadow('md'),
            cm.transition('shadow'),
          )}
        >
          {t('notFound.goDashboard', {}, { defaultValue: 'Open dashboard' })}
        </Link>
        <Link
          to="/queue"
          className={cm.cn(
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('notFound.goQueue', {}, { defaultValue: 'Open queue' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
        </Link>
      </div>
    </div>
  )
}

export default NotFound
