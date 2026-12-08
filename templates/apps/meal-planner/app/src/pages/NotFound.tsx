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
        cm.sp('p', 6),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.textAlign('center'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('primary-container'),
          cm.sp('mb', 6),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), cm.textColor('primary'))}
        >
          ramen_dining
        </span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
          cm.sp('mb', 2),
        )}
      >
        404
      </p>
      <h1
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize('3xl'),
          cm.when({ from: 'md' }).textSize('4xl'),
          cm.letterSpacing('tight'),
          cm.sp('mb', 3),
        )}
      >
        {t('simmer.notFound.heading', {}, { defaultValue: 'This shelf is bare' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.textColor('on-surface-variant'),
          cm.maxW('md'),
          cm.sp('mb', 8),
        )}
      >
        {t(
          'simmer.notFound.body',
          { app: APP_NAME },
          {
            defaultValue:
              "We couldn't find the page you were looking for. Try heading back to your week.",
          },
        )}
      </p>
      <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
        <Link
          to="/plan"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
            cm.shadow('sm'),
          )}
        >
          {t('simmer.notFound.planCta', {}, { defaultValue: 'Go to your plan' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.textColor('on-surface'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline'),
            cm.when({ on: 'hover' }).bgColor('surface-variant'),
            cm.transition('colors'),
          )}
        >
          {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
        </Link>
      </div>
    </div>
  )
}
