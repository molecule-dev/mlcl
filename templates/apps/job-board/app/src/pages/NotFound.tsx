import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 16),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.textCenter,
        cm.stack(6),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
        )}
      >
        {t('notFound.eyebrow', {}, { defaultValue: '404' })}
      </p>
      <h1
        className={cm.cn(
          cm.textSize('5xl'),
          cm.when({ from: 'md' }).textSize('6xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {t('notFound.heading', {}, { defaultValue: 'That role is no longer open.' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('medium'),
          cm.lineHeight('relaxed'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'notFound.body',
          {},
          {
            defaultValue:
              'The page you\u2019re looking for moved on to its next chapter. The best opportunities are still on the board.',
          },
        )}
      </p>
      <div
        className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }))}
      >
        <Link
          to="/jobs"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          {t('notFound.browseJobs', {}, { defaultValue: 'Browse open roles' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('notFound.backHome', {}, { defaultValue: 'Back to home \u2192' })}
        </Link>
      </div>
    </div>
  )
}
